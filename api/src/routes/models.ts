import { Router } from "express";
import { z } from "zod";
import multer from "multer";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/apiError";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import type { Role } from "@prisma/client";
import { getSignedUrl, removeManyFromBucket, uploadToBucket } from "../services/supabaseStorage";

const editorAllowed: Role[] = ["admin", "editor"];
const adminAllowed: Role[] = ["admin"];

export const modelsRouter = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const AllowedAvatarMime = new Set(["image/jpeg", "image/png", "image/webp"]);

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseTags(input: unknown) {
  if (Array.isArray(input)) {
    return input.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  }
  if (typeof input !== "string") return [];
  const trimmed = input.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) return parsed.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  } catch {
    // fall through to comma parsing
  }
  return trimmed
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function extFromMime(mimeType: string) {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "img";
}

async function resolveModelProfileUrl(profileImagePath: string | null, profileImageUrl: string | null) {
  if (!profileImagePath || !profileImageUrl) return null;
  try {
    return await getSignedUrl(profileImagePath, 60 * 60);
  } catch {
    return profileImageUrl;
  }
}

modelsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const Q = z.object({
      search: z.string().optional(),
      tag: z.string().optional(),
    });
    const parsed = Q.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "Invalid query", parsed.error.flatten());

    const search = parsed.data.search?.trim();
    const tag = parsed.data.tag?.trim();

    const models = await prisma.model.findMany({
      where: {
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { stageName: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(tag
          ? {
              tags: {
                hasSome: [tag.toLowerCase()],
              },
            }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { _count: { select: { media: true } } },
    });

    const withResolvedProfile = await Promise.all(
      models.map(async (m) => ({
        ...m,
        profileImageUrl: await resolveModelProfileUrl(m.profileImagePath ?? null, m.profileImageUrl ?? null),
      }))
    );

    return res.json({
      ok: true,
      data: withResolvedProfile.map((m) => ({ ...m, mediaCount: m._count.media })),
    });
  })
);

modelsRouter.post(
  "/",
  requireAuth,
  requireRole(adminAllowed),
  upload.single("profileImage"),
  asyncHandler(async (req, res) => {
    const Body = z.object({
      name: z.string().min(1),
      stageName: z.string().min(1),
      tags: z.any().optional(),
    });
    const rawName = Array.isArray(req.body.name) ? req.body.name[0] : req.body.name;
    const rawStageName = Array.isArray(req.body.stageName) ? req.body.stageName[0] : req.body.stageName;
    const rawTags = Array.isArray(req.body.tags) ? req.body.tags[0] : req.body.tags;
    const parsed = Body.safeParse({ name: rawName, stageName: rawStageName, tags: rawTags });
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const avatarFile = req.file;
    let avatarPath: string | null = null;
    let avatarUrl: string | null = null;
    if (avatarFile) {
      const mimeType = String(avatarFile.mimetype ?? "");
      if (!AllowedAvatarMime.has(mimeType)) {
        throw new ApiError(400, `Unsupported profile image type: ${mimeType}`);
      }
      const ext = extFromMime(mimeType);
      const slug = slugify(parsed.data.stageName);
      const uploaded = await uploadToBucket({
        folder: `models/${slug}`,
        fileBuffer: avatarFile.buffer,
        fileName: `profile-${Date.now()}.${ext}`,
        contentType: mimeType,
      });
      avatarPath = uploaded.storagePath;
      avatarUrl = uploaded.publicUrl;
    }

    const next = await prisma.model.create({
      data: {
        name: parsed.data.name,
        stageName: parsed.data.stageName,
        tags: parseTags(parsed.data.tags),
        profileImagePath: avatarPath,
        profileImageUrl: avatarUrl,
      },
    });

    return res.status(201).json({
      ok: true,
      data: {
        ...next,
        profileImageUrl: await resolveModelProfileUrl(next.profileImagePath ?? null, next.profileImageUrl ?? null),
      },
    });
  })
);

modelsRouter.patch(
  "/:modelId",
  requireAuth,
  requireRole(adminAllowed),
  upload.single("profileImage"),
  asyncHandler(async (req, res) => {
    const Body = z.object({
      name: z.string().optional(),
      stageName: z.string().optional(),
      tags: z.any().optional(),
    });
    const rawName = Array.isArray(req.body.name) ? req.body.name[0] : req.body.name;
    const rawStageName = Array.isArray(req.body.stageName) ? req.body.stageName[0] : req.body.stageName;
    const rawTags = Array.isArray(req.body.tags) ? req.body.tags[0] : req.body.tags;
    const parsed = Body.safeParse({ name: rawName, stageName: rawStageName, tags: rawTags });
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const modelId = Array.isArray(req.params.modelId) ? req.params.modelId[0] : req.params.modelId;
    const existing = await prisma.model.findUnique({ where: { id: modelId } });
    if (!existing) throw new ApiError(404, "Model not found");

    const avatarFile = req.file;
    let nextAvatarPath: string | undefined;
    let nextAvatarUrl: string | undefined;
    if (avatarFile) {
      const mimeType = String(avatarFile.mimetype ?? "");
      if (!AllowedAvatarMime.has(mimeType)) {
        throw new ApiError(400, `Unsupported profile image type: ${mimeType}`);
      }
      const ext = extFromMime(mimeType);
      const slug = slugify(parsed.data.stageName ?? existing.stageName);
      const uploaded = await uploadToBucket({
        folder: `models/${slug}`,
        fileBuffer: avatarFile.buffer,
        fileName: `profile-${Date.now()}.${ext}`,
        contentType: mimeType,
      });
      nextAvatarPath = uploaded.storagePath;
      nextAvatarUrl = uploaded.publicUrl;
    }

    const next = await prisma.model.update({
      where: { id: modelId },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.stageName ? { stageName: parsed.data.stageName } : {}),
        ...(parsed.data.tags !== undefined ? { tags: parseTags(parsed.data.tags) } : {}),
        ...(nextAvatarPath ? { profileImagePath: nextAvatarPath, profileImageUrl: nextAvatarUrl ?? null } : {}),
      },
    });

    if (nextAvatarPath && existing.profileImagePath && existing.profileImagePath !== nextAvatarPath) {
      try {
        await removeManyFromBucket([existing.profileImagePath]);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("[models] Failed to remove previous profile image", err);
      }
    }

    return res.json({
      ok: true,
      data: {
        ...next,
        profileImageUrl: await resolveModelProfileUrl(next.profileImagePath ?? null, next.profileImageUrl ?? null),
      },
    });
  })
);

modelsRouter.delete(
  "/:modelId",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const modelId = Array.isArray(req.params.modelId) ? req.params.modelId[0] : req.params.modelId;
    const model = await prisma.model.findUnique({ where: { id: modelId } });
    if (!model) throw new ApiError(404, "Model not found");

    const media = await prisma.media.findMany({
      where: { modelId },
      select: { id: true, storagePath: true },
    });

    // Delete DB rows first to guarantee app-level consistency.
    // Relations from Media -> metadata/jobs are cascade-deleted by schema.
    await prisma.$transaction(async (tx) => {
      await tx.media.deleteMany({ where: { modelId } });
      await tx.model.delete({ where: { id: modelId } });
    });

    // Best-effort cleanup in object storage for model media.
    try {
      await removeManyFromBucket([
        ...media.map((m) => m.storagePath),
        ...(model.profileImagePath ? [model.profileImagePath] : []),
      ]);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[models] Storage cleanup failed after model delete", err);
    }

    return res.json({ ok: true });
  })
);

