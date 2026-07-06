import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { asyncHandler } from "../utils/asyncHandler";
import { prisma } from "../prisma";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/dashboard",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const [totalModels, totalMedia, pendingReview, approvedMedia] = await Promise.all([
      prisma.model.count(),
      prisma.media.count(),
      prisma.media.count({ where: { status: "pending" } }),
      prisma.media.count({ where: { status: "approved" } }),
    ]);

    const recentMedia = await prisma.media.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { model: true },
    });

    const recent = recentMedia.map((m) => ({
      id: m.id,
      type: "upload" as const,
      title: `${m.model.name} • ${m.type.toUpperCase()} uploaded`,
      time: m.createdAt.toISOString(),
    }));

    return res.json({
      ok: true,
      data: {
        totalModels,
        totalMedia,
        pendingReview,
        approvedMedia,
        recent,
      },
    });
  })
);

