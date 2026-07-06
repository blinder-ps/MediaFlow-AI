import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { ApiError } from "../utils/apiError";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import type { Role } from "@prisma/client";

const adminAllowed: Role[] = ["admin"];

export const settingsRouter = Router();

settingsRouter.get(
  "/settings/bootstrap",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (_req, res) => {
    // Returns feature flags and config from DB/settings.
    const keys = ["n8n.webhookUrl", "ai.model", "ai.enabled"];
    const rows = await prisma.settings.findMany({ where: { key: { in: keys } } });
    const byKey = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, unknown>;

    return res.json({
      ok: true,
      data: {
        n8nWebhookUrl: byKey["n8n.webhookUrl"],
        aiModel: byKey["ai.model"],
        aiEnabled: byKey["ai.enabled"] ?? true,
      },
    });
  })
);

settingsRouter.get(
  "/settings",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const Q = z.object({ keys: z.string().optional() });
    const parsed = Q.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "Invalid query", parsed.error.flatten());

    const keys = parsed.data.keys
      ? parsed.data.keys.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;

    const rows = await prisma.settings.findMany({
      where: keys ? { key: { in: keys } } : undefined,
      orderBy: { key: "asc" },
      take: 200,
    });

    return res.json({ ok: true, data: rows });
  })
);

settingsRouter.put(
  "/settings",
  requireAuth,
  requireRole(adminAllowed),
  asyncHandler(async (req, res) => {
    const Body = z.object({
      key: z.string().min(1).max(200),
      value: z.unknown(),
    });
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const next = await prisma.settings.upsert({
      where: { key: parsed.data.key },
      update: { value: parsed.data.value as any },
      create: { key: parsed.data.key, value: parsed.data.value as any },
    });

    return res.json({ ok: true, data: next });
  })
);

