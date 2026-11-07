import 'dotenv/config';
import 'reflect-metadata';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { SentryService } from '../common/monitoring/sentry.service';
import { CRON_JOBS, findCronJob } from './cron-jobs';

/**
 * Host-cron CLI: `node dist/cli/run-cron.js <job>`.
 *
 * Exit codes: 0 the job succeeded, 1 the job failed or was refused by the release
 * boundary in a restricted runtime (no context is created), 2 usage (unknown or missing
 * job name). A failure to close the context is a `warning:` line naming the job
 * and never changes the exit code; a job failure is always logged first.
 * An unknown job is rejected BEFORE the application context is created, so a
 * typo never boots the database pool. The CLI opens no network listener; the
 * HTTP routes keep their CronSecretGuard.
 */
export interface CronCliDependencies {
  createContext: () => Promise<INestApplicationContext>;
  out: (line: string) => void;
  err: (line: string) => void;
  /** Defaults to process.env; injectable for the release-boundary tests. */
  environment?: Readonly<Record<string, string | undefined>>;
}

export async function runCronCli(
  argv: readonly string[],
  deps: CronCliDependencies,
): Promise<number> {
  const name = argv[0];
  const job = name === undefined ? undefined : findCronJob(name);
  if (job === undefined) {
    const known = CRON_JOBS.map((entry) => entry.name).join(', ');
    deps.err(`usage: run-cron <job>; known jobs: ${known}`);
    return 2;
  }

  // ADR-007 / RELEASE-AUTH-AC-006: cron and queue execution sit inside the
  // release-authority envelope. The HTTP guard enforces it for routes; this CLI
  // bypasses Nest guards, so it applies the same boundary itself and refuses
  // before any application context (database pool) is created. No release
  // profile is approved, so a restricted runtime cannot prove admission.
  const environment = deps.environment ?? process.env;
  if (isReleaseRestrictedRuntime(environment)) {
    deps.err(
      `cron job ${job.name} refused: this BrightPath release is not authorized to run jobs in a restricted runtime`,
    );
    return 1;
  }

  const context = await deps.createContext();
  try {
    const result = await job.run(context);
    deps.out(JSON.stringify(result ?? { ok: true }));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    deps.err(`cron job ${job.name} failed: ${message}`);
    return 1;
  } finally {
    try {
      await context.close();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      deps.err(
        `warning: cron job ${job.name} context close failed: ${message}`,
      );
    }
  }
}

export async function createCronContext(): Promise<INestApplicationContext> {
  // Same Sentry initialisation as the server entry, so job failures are captured.
  await new SentryService().init();
  return NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
}

if (require.main === module) {
  runCronCli(process.argv.slice(2), {
    createContext: createCronContext,
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  })
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`cron CLI bootstrap failed: ${message}`);
      process.exit(1);
    });
}
