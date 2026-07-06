import { Router } from "express";
import { z } from "zod";
import multer from "multer";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/apiError";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import type { MediaStatus, MediaType, Role } from "@prisma/client";
import { uploadToBucket, getPublicUrl, getSignedUrl, moveInBucket } from "../services/supabaseStorage";
import { sendToN8nWebhook } from "../services/n8n";
import { env } from "../env";

const editorAllowed: Role[] = ["admin", "editor"];
const MAX_PARALLEL_UPLOADS = 4;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
});

const AllowedMime = {
  image: ["image/jpeg", "image/png", "image/webp"],
  video: ["video/mp4", "video/quicktime", "video/x-matroska"],
} as const;

function mapType(type: string): MediaType {
  if (type === "image") return "image";
  if (type === "video") return "video";
  throw new ApiError(400, "Invalid media type");
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function extensionFrom(mimeType: string, originalName: string) {
  const byMime: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/x-matroska": "mkv",
  };
  if (byMime[mimeType]) return byMime[mimeType];
  const dot = originalName.lastIndexOf(".");
  if (dot > -1 && dot < originalName.length - 1) return originalName.slice(dot + 1).toLowerCase();
  return "bin";
}

async function runWithConcurrency<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<T[]> {
  const bounded = Math.max(1, concurrency);
  const output: T[] = new Array(tasks.length);
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const taskIndex = cursor;
      cursor += 1;
      output[taskIndex] = await tasks[taskIndex]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(bounded, tasks.length) }, () => worker()));
  return output;
}

async function resolveRenderableUrl(storagePath: string, fallbackUrl: string) {
  if (env.SUPABASE_STORAGE_PUBLIC) return fallbackUrl;
  try {
    return await getSignedUrl(storagePath, env.SUPABASE_SIGNED_URL_EXPIRES_IN_SECONDS);
  } catch {
    // Keep API responses resilient even if one object cannot be signed.
    return fallbackUrl;
  }
}

async function finalizeApprovedMediaName(mediaId: string) {
  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    include: { model: true, metadata: true },
  });
  if (!media || !media.metadata) return;

  const modelSlug = slugify(media.model.stageName || media.model.name || "model");
  const tagPart = slugify((media.metadata.tags ?? []).slice(0, 2).join("_")) || "tag";
  const descPart = slugify(media.metadata.description).split("_").slice(0, 6).join("_") || "description";
  const ext = extensionFrom(media.mimeType, media.storagePath);
  const finalFileName = `${modelSlug}_${tagPart}_${descPart}.${ext}`;
  const nextPath = `${modelSlug}/approved/${finalFileName}`;

  if (media.storagePath !== nextPath) {
    await moveInBucket(media.storagePath, nextPath);
    const nextFileUrl = await getPublicUrl(nextPath);
    await prisma.media.update({
      where: { id: mediaId },
      data: { storagePath: nextPath, fileUrl: nextFileUrl },
    });
  }
}

export const mediaRouter = Router();

mediaRouter.get(
  "/media/jobs/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const Query = z.object({
      ids: z.string().min(1),
    });
    const parsed = Query.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "Invalid query", parsed.error.flatten());
    const ids = Array.from(
      new Set(
        parsed.data.ids
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );
    if (ids.length === 0) throw new ApiError(400, "No job ids provided");

    const jobs = await prisma.aiJob.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        mediaId: true,
        status: true,
        attempts: true,
        lastError: true,
      },
    });

    const summary = jobs.reduce(
      (acc, job) => {
        acc[job.status] += 1;
        return acc;
      },
      { queued: 0, processing: 0, succeeded: 0, failed: 0 }
    );

    return res.json({ ok: true, data: { jobs, summary } });
  })
);

mediaRouter.get(
  "/media",
  requireAuth,
  asyncHandler(async (req, res) => {
    const Q = z.object({
      status: z.enum(["draft", "pending", "approved", "rejected"]).optional(),
      modelId: z.string().optional(),
      tag: z.string().optional(),
      limit: z.coerce.number().optional(),
    });
    const parsed = Q.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "Invalid query", parsed.error.flatten());

    const limit = Math.min(parsed.data.limit ?? 30, 100);
    const items = await prisma.media.findMany({
      where: {
        ...(parsed.data.status ? { status: parsed.data.status as MediaStatus } : {}),
        ...(parsed.data.modelId ? { modelId: parsed.data.modelId } : {}),
        ...(parsed.data.tag
          ? { metadata: { tags: { hasSome: [parsed.data.tag.toLowerCase()] } } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { metadata: true, model: true },
    });
    const resolved = await Promise.all(
      items.map(async (m) => {
        const url = await resolveRenderableUrl(m.storagePath, m.fileUrl);
        return { ...m, fileUrl: url };
      })
    );
    return res.json({ ok: true, data: resolved });
  })
);

mediaRouter.get(
  "/media/:mediaId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const mediaId = Array.isArray(req.params.mediaId) ? req.params.mediaId[0] : req.params.mediaId;
    if (!mediaId) throw new ApiError(400, "Invalid mediaId");
    const item = await prisma.media.findUnique({
      where: { id: mediaId },
      include: { metadata: true, model: true },
    });
    if (!item) throw new ApiError(404, "Media not found");
    const url = await resolveRenderableUrl(item.storagePath, item.fileUrl);
    return res.json({ ok: true, data: { ...item, fileUrl: url } });
  })
);

mediaRouter.post(
  "/media/upload",
  requireAuth,
  requireRole(editorAllowed),
  upload.array("files", 50),
  asyncHandler(async (req, res) => {
    const Body = z.object({
      modelId: z.string().min(1),
      type: z.enum(["image", "video"]),
    });
    const rawModelId = Array.isArray(req.body.modelId) ? req.body.modelId[0] : req.body.modelId;
    const rawType = Array.isArray(req.body.type) ? req.body.type[0] : req.body.type;
    const parsed = Body.safeParse({ modelId: rawModelId, type: rawType });
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const files = (req.files as any[] | undefined) ?? undefined;
    if (!files || files.length === 0) throw new ApiError(400, "No files uploaded");

    const type = parsed.data.type;
    const allowed = AllowedMime[type];

    const modelId = parsed.data.modelId;

    const model = await prisma.model.findUnique({ where: { id: modelId } });
    if (!model) throw new ApiError(404, "Model not found");

    const created: Array<{ mediaId: string; aiJobId: string; fileName: string }> = [];
    const errors: Array<{ originalName: string; error: string }> = [];
    const modelSlug = slugify(model.stageName || model.name || "model");
    let nextSequence = (await prisma.media.count({ where: { modelId, type: mapType(type) } })) + 1;

    const tasks = files.map((f) => async () => {
      const mimetype = String(f.mimetype ?? "");
      const allowedList = allowed as unknown as string[];
      if (!allowedList.includes(mimetype)) {
        errors.push({ originalName: String(f.originalname ?? "unknown"), error: `Unsupported file type: ${mimetype}` });
        return;
      }

      const ext = extensionFrom(mimetype, String(f.originalname ?? ""));

      try {
        let uploaded:
          | {
              storagePath: string;
              publicUrl: string;
            }
          | undefined;
        let chosenFileName = "";
        for (let attempt = 0; attempt < 12; attempt++) {
          const sequence = nextSequence;
          nextSequence += 1;
          const candidate = `${modelSlug}_${type === "image" ? "img" : "vid"}${sequence}.${ext}`;
          try {
            uploaded = await uploadToBucket({
              folder: `${modelSlug}/incoming`,
              fileBuffer: f.buffer,
              fileName: candidate,
              contentType: f.mimetype,
            });
            chosenFileName = candidate;
            break;
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            if (!message.toLowerCase().includes("already exists")) throw err;
          }
        }
        if (!uploaded) throw new Error("Could not allocate unique file name");

        const media = await prisma.media.create({
          data: {
            modelId,
            fileUrl: uploaded.publicUrl,
            storagePath: uploaded.storagePath,
            mimeType: mimetype,
            type: mapType(type),
            status: "draft",
          },
        });

        const aiJob = await prisma.aiJob.create({
          data: {
            mediaId: media.id,
            status: "queued",
            attempts: 0,
          },
        });

        created.push({ mediaId: media.id, aiJobId: aiJob.id, fileName: chosenFileName });
      } catch (err) {
        errors.push({
          originalName: String(f.originalname ?? "unknown"),
          error: err instanceof Error ? err.message : "Upload failed",
        });
      }
    });

    await runWithConcurrency(tasks, MAX_PARALLEL_UPLOADS);

    if (created.length === 0) {
      throw new ApiError(500, "Upload failed for all files", { errors });
    }

    // Worker will pick these up.
    return res.status(201).json({ ok: true, data: { items: created, errors } });
  })
);

mediaRouter.patch(
  "/media/:mediaId",
  requireAuth,
  requireRole(editorAllowed),
  asyncHandler(async (req, res) => {
    const Body = z.object({
      status: z.enum(["draft", "pending", "approved", "rejected"]).optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
      triggers: z.array(z.string()).optional(),
    });
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const mediaId = Array.isArray(req.params.mediaId) ? req.params.mediaId[0] : req.params.mediaId;
    if (!mediaId) throw new ApiError(400, "Invalid mediaId");
    const media = await prisma.media.findUnique({
      where: { id: mediaId },
      include: { metadata: true },
    });
    if (!media) throw new ApiError(404, "Media not found");

    const existingMetadata = (media as any).metadata as
      | { tags: string[]; triggers: string[]; description: string }
      | undefined;

    const nextStatus = parsed.data.status ?? media.status;
    const shouldApprove = nextStatus === "approved" && media.status !== "approved";

    const tags = parsed.data.tags
      ? parsed.data.tags.map((t) => t.trim()).filter(Boolean)
      : existingMetadata?.tags;
    const triggers = parsed.data.triggers
      ? parsed.data.triggers.map((t) => t.trim()).filter(Boolean)
      : existingMetadata?.triggers;

    const description =
      parsed.data.description !== undefined ? parsed.data.description.trim() : existingMetadata?.description;

    if (!description) throw new ApiError(400, "Missing description (or existing metadata)");

    await prisma.mediaMetadata.upsert({
      where: { mediaId },
      create: {
        mediaId,
        description,
        tags: tags ?? [],
        triggers: triggers ?? [],
      },
      update: {
        description,
        tags: tags ?? [],
        triggers: triggers ?? [],
      },
    });

    await prisma.media.update({
      where: { id: mediaId },
      data: { status: nextStatus, reviewedAt: new Date(), reviewedById: req.auth!.userId },
    });

    if (shouldApprove) {
      await finalizeApprovedMediaName(mediaId);
      const refreshedMedia = await prisma.media.findUnique({ where: { id: mediaId } });
      if (!refreshedMedia) throw new ApiError(404, "Media not found after finalization");

      const signedUrl = await getSignedUrl(refreshedMedia.storagePath, 60 * 60 * 24);
      const metadata = await prisma.mediaMetadata.findUnique({ where: { mediaId } });
      if (!metadata) throw new ApiError(500, "Metadata missing after update");

      const payload = {
        media_url: signedUrl,
        description: metadata.description,
        tags: metadata.tags,
        triggers: metadata.triggers,
      };

      const n8nResult = await sendToN8nWebhook(payload);

      await prisma.webhookEvent.create({
        data: {
          type: "media.approved",
          payload,
          status: n8nResult.ok ? "success" : "failed",
        },
      });
    }

    return res.json({ ok: true });
  })
);

mediaRouter.post(
  "/media/bulk-review",
  requireAuth,
  requireRole(editorAllowed),
  asyncHandler(async (req, res) => {
    const Body = z.object({
      items: z
        .array(
          z.object({
            mediaId: z.string().min(1),
            action: z.enum(["approve", "reject"]),
          })
        )
        .min(1),
    });
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const results: Array<{ mediaId: string; ok: boolean; error?: string }> = [];

    for (const item of parsed.data.items) {
      try {
        const media = await prisma.media.findUnique({
          where: { id: item.mediaId },
          include: { metadata: true },
        });
        if (!media) throw new ApiError(404, "Media not found");

        const md = (media as any).metadata as undefined | { description: string; tags: string[]; triggers: string[] };
        const nextStatus: MediaStatus = item.action === "approve" ? "approved" : "rejected";

        if (nextStatus === "approved" && !md) {
          throw new ApiError(400, "AI metadata missing; generate metadata first");
        }

        await prisma.media.update({
          where: { id: item.mediaId },
          data: {
            status: nextStatus,
            reviewedAt: new Date(),
            reviewedById: req.auth!.userId,
          },
        });

        if (nextStatus === "approved" && md) {
          await finalizeApprovedMediaName(item.mediaId);
          const refreshedMedia = await prisma.media.findUnique({ where: { id: item.mediaId } });
          if (!refreshedMedia) throw new ApiError(404, "Media not found after finalization");
          const signedUrl = await getSignedUrl(refreshedMedia.storagePath, 60 * 60 * 24);
          const payload = {
            media_url: signedUrl,
            description: md.description,
            tags: md.tags,
            triggers: md.triggers,
          };

          const n8nResult = await sendToN8nWebhook(payload);
          await prisma.webhookEvent.create({
            data: {
              type: "media.approved",
              payload,
              status: n8nResult.ok ? "success" : "failed",
            },
          });
        }

        results.push({ mediaId: item.mediaId, ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        results.push({ mediaId: item.mediaId, ok: false, error: message });
      }
    }

    return res.json({ ok: true, data: results });
  })
);

