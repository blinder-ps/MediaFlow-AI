import cors from "cors";
import express from "express";
import { env } from "./env";
import { authRouter } from "./routes/auth";
import { modelsRouter } from "./routes/models";
import { mediaRouter } from "./routes/media";
import { tagsRouter } from "./routes/tags";
import { settingsRouter } from "./routes/settings";
import { usersRouter } from "./routes/users";
import { dashboardRouter } from "./routes/dashboard";
import { ApiError } from "./utils/apiError";

export function createApp() {
  const app = express();
  const configuredOrigin = env.CORS_ORIGIN;

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow server-to-server and tools without Origin header.
        if (!origin) return callback(null, true);

        const isConfigured = origin === configuredOrigin;
        const isLocalhost =
          /^http:\/\/localhost:\d+$/.test(origin) || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin);

        if (isConfigured || isLocalhost) return callback(null, true);
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "10mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use("/api/auth", authRouter);
  app.use("/api/models", modelsRouter);
  app.use("/api", mediaRouter);
  app.use("/api", tagsRouter);
  app.use("/api", settingsRouter);
  app.use("/api", usersRouter);
  app.use("/api", dashboardRouter);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ ok: false, error: err.message, details: err.details });
    }
    // eslint-disable-next-line no-console
    console.error("[api] unhandled error", err);
    return res.status(500).json({ ok: false, error: "Internal server error" });
  });

  return app;
}

