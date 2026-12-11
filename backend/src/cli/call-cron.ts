import { findCronJob, CRON_JOBS } from './cron-jobs';

/**
 * Host scheduler HTTP caller: `node dist/cli/call-cron.js <job>`.
 *
 * CTO delegated decision 1 of 2026-12-11 (delegated, not owner-signed;
 * docs/product/owner-decisions/CTO_DELEGATED_DECISIONS_2026-12-11-SCHEDULER.md):
 * host cron on the machine that runs the backend calls each scheduled route
 * over HTTP with the cron secret. This caller runs inside the backend
 * container, so the request goes to the backend's own loopback listener and
 * passes every global guard (release admission, cron secret) exactly as any
 * other request does. It runs no handler itself and decides nothing.
 *
 * The secret is read from this process's own environment (CRON_SECRET) and
 * sent only as the Authorization header; it never appears in argv, in output
 * or in the crontab line, and is never printed.
 *
 * Exit codes: 0 the route answered 2xx; 1 CRON_SECRET unset (no request is
 * made), a non-2xx answer or a transport failure; 2 usage (unknown or missing
 * job name, checked before any request).
 */
export interface CallCronDependencies {
  fetch: (
    url: string,
    init: { headers: Record<string, string>; signal: AbortSignal },
  ) => Promise<{ status: number; text: () => Promise<string> }>;
  out: (line: string) => void;
  err: (line: string) => void;
  environment: Readonly<Record<string, string | undefined>>;
}

/** Longest a call may run: under the 300 s function limit the routes assume. */
export const CALL_CRON_TIMEOUT_MS = 290_000;
/** Longest answer body echoed to the log; the routes return small summaries. */
const MAX_BODY_CHARS = 2_000;

export async function callCronCli(
  argv: readonly string[],
  deps: CallCronDependencies,
): Promise<number> {
  const name = argv[0];
  const job = name === undefined ? undefined : findCronJob(name);
  if (job === undefined) {
    const known = CRON_JOBS.map((entry) => entry.name).join(', ');
    deps.err(`usage: call-cron <job>; known jobs: ${known}`);
    return 2;
  }
  const secret = deps.environment.CRON_SECRET;
  if (!secret) {
    deps.err(`cron call ${job.name} refused: CRON_SECRET is not set`);
    return 1;
  }
  const port = Number(deps.environment.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    deps.err(`cron call ${job.name} refused: PORT is not a TCP port`);
    return 1;
  }
  const url = `http://127.0.0.1:${port}${job.vercelPath}`;
  try {
    const response = await deps.fetch(url, {
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(CALL_CRON_TIMEOUT_MS),
    });
    const body = (await response.text()).slice(0, MAX_BODY_CHARS);
    const line = `cron call ${job.name} GET ${job.vercelPath} -> ${response.status} ${body}`;
    if (response.status >= 200 && response.status < 300) {
      deps.out(line);
      return 0;
    }
    deps.err(line);
    return 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    deps.err(`cron call ${job.name} failed: ${message}`);
    return 1;
  }
}

/* istanbul ignore next -- process entry; callCronCli carries the logic */
if (require.main === module) {
  callCronCli(process.argv.slice(2), {
    fetch: (url, init) => fetch(url, init),
    out: (line) => console.log(line),
    err: (line) => console.error(line),
    environment: process.env,
  })
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`cron call bootstrap failed: ${message}`);
      process.exit(1);
    });
}
