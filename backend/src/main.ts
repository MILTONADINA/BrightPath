import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { SentryService } from './common/monitoring/sentry.service';
import { configureApp } from './app-setup';
import { resolveSchedulerMode } from './server-runtime.helper';

// Long-running server entry — used for local dev and any container/VM host.
// The Vercel serverless deployment uses `api/index.ts`, which shares the same
// `configureApp()` so the two deployment shapes never drift.
async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Validate runtime settings before any I/O so a malformed value stops boot.
  const schedulerMode = resolveSchedulerMode(process.env);

  // Initialise Sentry as early as possible so all subsequent errors are captured.
  // SentryService degrades gracefully when @sentry/node is not installed or DSN is absent.
  await new SentryService().init();

  const app = await NestFactory.create(AppModule);

  // SIGTERM/SIGINT (container stop, systemd, redeploy): enableShutdownHooks runs
  // app.close(), which fires every onModuleDestroy — PrismaService disconnects
  // the pool and CacheService clears its sweep timer — before the process exits.
  app.enableShutdownHooks();

  // Only this non-serving entry may authorize the offline OpenAPI export path.
  // The Vercel handler never passes this capability, so a deployed environment
  // variable cannot expose the unreleased development contract.
  configureApp(app, { allowSwaggerExport: true });

  // SWAGGER_EXPORT mode writes openapi.json inside configureApp() and has no
  // reason to serve traffic. It used to fall through to app.listen() and run
  // forever, so every `npm run swagger:export` leaked a live server that had to
  // be found and killed by hand (and, if one was still holding :3000, the next
  // export died on EADDRINUSE). Shut down and return instead; closing the app
  // releases the Prisma pool and the other handles so the process exits on its
  // own, with no process.exit() to truncate pending writes.
  if (process.env.SWAGGER_EXPORT === 'true') {
    await app.close();
    logger.log('OpenAPI spec exported — exiting without starting the server');
    // close() is NOT sufficient on its own: initialised SDK clients (Firebase
    // Admin in particular) keep handles open, so the process sat idle forever
    // and had to be killed by hand — and a leftover one holding :3000 made the
    // NEXT export die on EADDRINUSE. Exiting explicitly is safe here because
    // openapi.json is already on disk (writeFileSync in app-setup) before this
    // line runs, so there is nothing pending to truncate.
    process.exit(0);
    // Unreachable in production, but process.exit is stubbed under test — and a
    // bare exit call is not a control-flow guarantee to a reader either. Return
    // so export mode can never fall through into app.listen().
    return;
  }

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`Scheduler mode: ${schedulerMode}`);
  logger.log(`Backend server running on http://localhost:${port}`);
}
void bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  new Logger('Bootstrap').error(`Backend bootstrap failed: ${message}`);
  process.exit(1);
});
