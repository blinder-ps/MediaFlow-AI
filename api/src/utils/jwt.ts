import jwt from "jsonwebtoken";
import { env } from "../env";
import type { Role } from "@prisma/client";

export function signToken(payload: { userId: string; email: string; role: Role }, rememberMe: boolean) {
  const expiresIn = rememberMe ? env.JWT_EXPIRES_IN_ADMIN_SECONDS : env.JWT_EXPIRES_IN_EDITOR_SECONDS;
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
}

