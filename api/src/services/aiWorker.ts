import { prisma } from "../prisma";
import { generateMediaMetadata } from "./grokAI";
import { env } from "../env";
import { getSignedUrl } from "./supabaseStorage";

export function startAiWorker() {
  let stopped = false;
  let currentIntervalMs = env.AI_WORKER_INTERVAL_MS;
  let hadDbConnectivityIssue = false;
  const concurrency = Math.max(1, env.AI_WORKER_CONCURRENCY);
  let activeJobs = 0;

  const MAX_BACKOFF_MS = 60_000;

  function nextTickDelay() {
    return currentIntervalMs;
  }

  function isDbNotReachableError(err: unknown) {
    if (!err || typeof err !== "object") return false;
    const maybe = err as { code?: string; message?: string };
    if (maybe.code === "P1001") return true;
    return typeof maybe.message === "string" && maybe.message.includes("Can't reach database server");
  }

  async function tick() {
    if (stopped) return;

    try {
      const availableSlots = Math.max(0, concurrency - activeJobs);
      if (availableSlots === 0) return;

      const jobs = await prisma.aiJob.findMany({
        where: { status: "queued" },
        orderBy: { createdAt: "asc" },
        take: availableSlots,
        select: { id: true },
      });

      const claimed = await Promise.all(
        jobs.map(async (job) => {
          const updated = await prisma.aiJob.updateMany({
            where: { id: job.id, status: "queued" },
            data: { status: "processing", startedAt: new Date() },
          });
          return updated.count === 1 ? job.id : null;
        })
      );

      const claimedIds = claimed.filter((id): id is string => Boolean(id));
      for (const jobId of claimedIds) {
        activeJobs += 1;
        void processJob(jobId).finally(() => {
          activeJobs = Math.max(0, activeJobs - 1);
        });
      }
      // Reset backoff after successful DB interaction.
      if (hadDbConnectivityIssue) {
        // eslint-disable-next-line no-console
        console.log("[aiWorker] Database connectivity restored.");
      }
      hadDbConnectivityIssue = false;
      currentIntervalMs = env.AI_WORKER_INTERVAL_MS;
    } catch (err) {
      if (isDbNotReachableError(err)) {
        if (!hadDbConnectivityIssue) {
          // eslint-disable-next-line no-console
          console.error("[aiWorker] Database unreachable. Worker will retry with backoff.");
        }
        hadDbConnectivityIssue = true;
        currentIntervalMs = Math.min(currentIntervalMs * 2, MAX_BACKOFF_MS);
      } else {
        console.error("[aiWorker] tick error", err);
      }
    } finally {
      if (!stopped) {
        setTimeout(() => tick(), nextTickDelay());
      }
    }
  }

  async function processJob(jobId: string) {
    const job = await prisma.aiJob.findUnique({
      where: { id: jobId },
      include: { media: true },
    });

    if (!job || !job.media) return;

    try {
      const signedUrl = await getSignedUrl(job.media.storagePath, 60 * 60);

      const fields = await generateMediaMetadata({
        fileUrl: signedUrl,
        mimeType: job.media.mimeType,
      });

      await prisma.mediaMetadata.upsert({
        where: { mediaId: job.mediaId },
        create: {
          mediaId: job.mediaId,
          description: fields.description,
          tags: fields.tags,
          triggers: fields.triggers,
        },
        update: {
          description: fields.description,
          tags: fields.tags,
          triggers: fields.triggers,
        },
      });

      await prisma.media.update({
        where: { id: job.mediaId },
        data: { status: "pending" },
      });

      await prisma.aiJob.update({
        where: { id: jobId },
        data: {
          status: "succeeded",
          completedAt: new Date(),
          lastError: null,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown AI error";
      const nextAttempts = job.attempts + 1;

      if (nextAttempts >= env.AI_MAX_ATTEMPTS) {
        await prisma.aiJob.update({
          where: { id: jobId },
          data: {
            status: "failed",
            lastError: message,
            attempts: nextAttempts,
          },
        });

        await prisma.media.update({
          where: { id: job.mediaId },
          data: { status: "draft" },
        });
      } else {
        await prisma.aiJob.update({
          where: { id: jobId },
          data: {
            status: "queued",
            attempts: nextAttempts,
            lastError: message,
          },
        });
      }
    }
  }

  void tick();

  return () => {
    stopped = true;
  };
}
