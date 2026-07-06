import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "../prisma";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/apiError";
import { requireAuth } from "../middleware/requireAuth";
import { signToken } from "../utils/jwt";

export const authRouter = Router();

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const Body = z.object({
      email: z.string().email(),
      password: z.string().min(1),
      rememberMe: z.boolean().optional(),
    });
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "Invalid request body", parsed.error.flatten());

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new ApiError(401, "Invalid credentials");

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new ApiError(401, "Invalid credentials");

    const token = signToken(
      { userId: user.id, email: user.email, role: user.role },
      Boolean(parsed.data.rememberMe)
    );

    return res.json({
      ok: true,
      data: {
        token,
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      },
    });
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const authed = req.auth;
    const user = await prisma.user.findUnique({
      where: { id: authed!.userId },
      select: { id: true, email: true, name: true, role: true },
    });
    if (!user) throw new ApiError(401, "User not found");

    return res.json({ ok: true, data: user });
  })
);

