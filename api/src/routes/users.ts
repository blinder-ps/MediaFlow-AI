import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/apiError";
import { requireAuth } from "../middleware/requireAuth";

export const usersRouter = Router();

usersRouter.patch(
  "/users/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const Body = z.object({
      name: z.string().min(1).max(120).optional(),
      email: z.string().email().optional(),
    });
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    if (!parsed.data.name && !parsed.data.email) throw new ApiError(400, "No updates provided");

    const next = await prisma.user.update({
      where: { id: req.auth!.userId },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
        ...(parsed.data.email ? { email: parsed.data.email.toLowerCase().trim() } : {}),
      },
      select: { id: true, email: true, name: true, role: true },
    });

    return res.json({ ok: true, data: next });
  })
);

