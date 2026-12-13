import 'dotenv/config';
import 'reflect-metadata';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { SentryService } from '../common/monitoring/sentry.service';
import { CRON_JOBS, findCronJob } from './cron-jobs';
import { ScheduledControlPlaneService } from '../release-authority/scheduled-control-plane.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Host-cron CLI: `node dist/cli/run-cron.js <job>`.
 *
 * Exit codes: 0 the job succeeded, 1 the job failed or was refused by the release
 * boundary in a restricted runtime, 2 usage (unknown or missing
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

  // Amendment 6: boot installs the same signed authority HTTP consults.
  // The shared runner also reads HTTP's uncached emergency-disable decision
  // before claiming work and immediately before effects; refusal exits 1.
  const environment = deps.environment ?? process.env;
  const restricted = isReleaseRestrictedRuntime(environment);
  const context = await deps.createContext();
  try {
    const result = restricted
      ? await context
          .get(ScheduledControlPlaneService)
          .run(job.admission, () => job.run(context))
      : await job.run(context);
    deps.out(JSON.stringify(result ?? { ok: true }));
    return restricted &&
      result !== null &&
      typeof result === 'object' &&
      'ok' in result &&
      result.ok === false
      ? 1
      : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      error instanceof DomainException &&
      error.code === ErrorCode.RELEASE_OPERATION_DISABLED
    ) {
      deps.err(
        `cron job ${job.name} refused: this BrightPath release is not authorized to run jobs in a restricted runtime`,
      );
      return 1;
    }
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
