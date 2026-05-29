import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { SentryService } from './common/monitoring/sentry.service';
import { configureApp } from './app-setup';

// Long-running server entry — used for local dev and any container/VM host.
// The Vercel serverless deployment uses `api/index.ts`, which shares the same
// `configureApp()` so the two deployment shapes never drift.
async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Initialise Sentry as early as possible so all subsequent errors are captured.
  // SentryService degrades gracefully when @sentry/node is not installed or DSN is absent.
  await new SentryService().init();

  const app = await NestFactory.create(AppModule);

  // Ensure onModuleDestroy hooks fire on SIGTERM/SIGINT (container stop/redeploy)
  app.enableShutdownHooks();

  configureApp(app);

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`Backend server running on http://localhost:${port}`);
}
void bootstrap();
