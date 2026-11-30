import express, { type NextFunction, type Request, type Response } from "express";
import type { VercelRequest, VercelResponse } from "@vercel/node";

import adminGrant from "../api/admin/credits/grant";
import adminOverview from "../api/admin/overview";
import assetDownloadUrl from "../api/assets/download-url";
import assetFinalize from "../api/assets/finalize";
import assets from "../api/assets";
import assetUploadUrl from "../api/assets/upload-url";
import assetUpload from "../api/assets/upload";
import assetDownload from "../api/assets/download";
import assetReference from "../api/assets/reference";
import config from "../api/config";
import authRegister from "../api/auth/register";
import authLogin from "../api/auth/login";
import authMe from "../api/auth/me";
import generationById from "../api/generations/[id]";
import generationEstimate from "../api/generations/estimate";
import generations from "../api/generations";
import health from "../api/health";
import me from "../api/me";
import media from "../api/media";
import projectById from "../api/projects/[id]";
import projects from "../api/projects";
import wallet from "../api/wallet";
import { runMigrations } from "./migrate";

type ApiHandler = (req: VercelRequest, res: VercelResponse) => unknown;

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; worker-src 'self' blob:; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com; connect-src 'self' https://*.supabase.co https://huggingface.co https://*.hf.co https://cdn.jsdelivr.net; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://*.supabase.co; object-src 'none'",
  );
  next();
});

app.use(express.json({ limit: "12mb" }));
app.use(express.urlencoded({ extended: false, limit: "2mb" }));

const dispatch = (handler: ApiHandler) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(
      handler(req as unknown as VercelRequest, res as unknown as VercelResponse),
    ).catch(next);
  };

app.all("/api/admin/credits/grant", dispatch(adminGrant));
app.all("/api/admin/overview", dispatch(adminOverview));
app.all("/api/assets/download-url", dispatch(assetDownloadUrl));
app.all("/api/assets/download", dispatch(assetDownload));
app.all("/api/assets/reference", dispatch(assetReference));
app.all("/api/assets/upload", dispatch(assetUpload));
app.all("/api/assets/finalize", dispatch(assetFinalize));
app.all("/api/assets/upload-url", dispatch(assetUploadUrl));
app.all("/api/assets", dispatch(assets));
app.all("/api/config", dispatch(config));
app.all("/api/auth/register", dispatch(authRegister));
app.all("/api/auth/login", dispatch(authLogin));
app.all("/api/auth/me", dispatch(authMe));
app.all("/api/generations/estimate", dispatch(generationEstimate));
app.all("/api/generations/:id", dispatch(generationById));
app.all("/api/generations", dispatch(generations));
app.all("/api/health", dispatch(health));
app.all("/api/me", dispatch(me));
app.all("/api/media", dispatch(media));
app.all("/api/projects/:id", dispatch(projectById));
app.all("/api/projects", dispatch(projects));
app.all("/api/wallet", dispatch(wallet));

app.use(express.static(process.cwd(), {
  extensions: ["html"],
  dotfiles: "deny",
  index: "index.html",
}));

app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ error: "not_found" });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  // Do not expose internal exception messages or credentials to visitors.
  console.error("SAM AI VIDEO request failed", error);
  if (!res.headersSent) res.status(500).json({ error: "internal_error" });
});

const port = Number(process.env.PORT || 3000);

async function start(): Promise<void> {
  if (process.env.DATABASE_URL) {
    await runMigrations();
  } else {
    console.warn("DATABASE_URL is not configured; database migrations were skipped.");
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`SAM AI VIDEO server listening on ${port}`);
  });
}

void start().catch(error => {
  console.error("SAM AI VIDEO startup failed", error);
  process.exitCode = 1;
});
