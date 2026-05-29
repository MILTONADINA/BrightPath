import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';
import { SentryService } from './common/monitoring/sentry.service';

// Vercel Fluid Compute serverless entry for the NestJS API.
// The Nest app is bootstrapped once per warm instance (Fluid Compute reuses
// the instance across concurrent requests), then each invocation forwards the
// raw (req, res) to the underlying Express adapter. Shares configureApp() with
// the long-running server entry (main.ts) so security headers / CORS /
// validation / the /api/v1 prefix are identical across both deployment shapes.
//
// Note: there is no app.listen() and no enableShutdownHooks() here — the
// platform owns the request lifecycle and graceful shutdown.

const expressApp = express();
let bootstrapPromise: Promise<void> | null = null;

async function bootstrap(): Promise<void> {
  await new SentryService().init();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
  );
  configureApp(app);
  await app.init();
}

export default async function handler(
  req: express.Request,
  res: express.Response,
): Promise<void> {
  bootstrapPromise ??= bootstrap();
  await bootstrapPromise;
  expressApp(req, res);
}
