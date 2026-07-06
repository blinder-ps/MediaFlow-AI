import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/apiError";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import type { Role } from "@prisma/client";

const editorAllowed: Role[] = ["admin", "editor"];
const adminAllowed: Role[] = ["admin"];

const TagsSchema = z.object({
  name: z.string().min(1).max(64),
});

export const tagsRouter = Router();

// ---- Tags ----

tagsRouter.get(
  "/tags",
  requireAuth,
  asyncHandler(async (req, res) => {
    const Q = z.object({ search: z.string().optional() });
    const parsed = Q.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "Invalid query", parsed.error.flatten());

    const search = parsed.data.search?.trim();
    const items = await prisma.tag.findMany({
      where: search ? { name: { contains: search, mode: "insensitive" } } : undefined,
      orderBy: { name: "asc" },
      take: 50,
    });
    return res.json({ ok: true, data: items });
  })
);

tagsRouter.post(
  "/tags",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const parsed = TagsSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const item = await prisma.tag.create({ data: { name: parsed.data.name.toLowerCase() } }).catch(() => null);
    if (!item) throw new ApiError(409, "Tag already exists");
    return res.status(201).json({ ok: true, data: item });
  })
);

tagsRouter.put(
  "/tags/:tagId",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const parsed = TagsSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const next = await prisma.tag.update({
      where: { id: Array.isArray(req.params.tagId) ? req.params.tagId[0] : req.params.tagId },
      data: { name: parsed.data.name.toLowerCase() },
    });
    return res.json({ ok: true, data: next });
  })
);

tagsRouter.delete(
  "/tags/:tagId",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    await prisma.tag.delete({
      where: { id: Array.isArray(req.params.tagId) ? req.params.tagId[0] : req.params.tagId },
    });
    return res.json({ ok: true });
  })
);

// ---- Triggers ----

tagsRouter.get(
  "/triggers",
  requireAuth,
  asyncHandler(async (req, res) => {
    const Q = z.object({ search: z.string().optional() });
    const parsed = Q.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "Invalid query", parsed.error.flatten());

    const search = parsed.data.search?.trim();
    const items = await prisma.trigger.findMany({
      where: search ? { name: { contains: search, mode: "insensitive" } } : undefined,
      orderBy: { name: "asc" },
      take: 50,
    });
    return res.json({ ok: true, data: items });
  })
);

tagsRouter.post(
  "/triggers",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const parsed = TagsSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const item = await prisma.trigger.create({ data: { name: parsed.data.name } }).catch(() => null);
    if (!item) throw new ApiError(409, "Trigger already exists");
    return res.status(201).json({ ok: true, data: item });
  })
);

tagsRouter.put(
  "/triggers/:triggerId",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const parsed = TagsSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const next = await prisma.trigger.update({
      where: { id: Array.isArray(req.params.triggerId) ? req.params.triggerId[0] : req.params.triggerId },
      data: { name: parsed.data.name },
    });
    return res.json({ ok: true, data: next });
  })
);

tagsRouter.delete(
  "/triggers/:triggerId",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    await prisma.trigger.delete({
      where: { id: Array.isArray(req.params.triggerId) ? req.params.triggerId[0] : req.params.triggerId },
    });
    return res.json({ ok: true });
  })
);

