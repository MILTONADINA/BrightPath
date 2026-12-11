import { CALL_CRON_TIMEOUT_MS, callCronCli } from './call-cron';
import { CRON_JOBS } from './cron-jobs';

/**
 * Host scheduler HTTP caller (CTO delegated decision 1, 2026-12-11, not
 * owner-signed): one loopback GET per job, the cron secret only in the
 * Authorization header, never in output, and a non-zero exit unless the
 * route answered 2xx.
 */
const SECRET = 'cron-secret-under-test-0123456789';

function harness(
  answer: { status: number; body?: string } | Error = { status: 200 },
  environment: Record<string, string | undefined> = { CRON_SECRET: SECRET },
) {
  const out: string[] = [];
  const err: string[] = [];
  const fetch = jest.fn(() =>
    answer instanceof Error
      ? Promise.reject(answer)
      : Promise.resolve({
          status: answer.status,
          text: () => Promise.resolve(answer.body ?? '{}'),
        }),
  );
  return {
    out,
    err,
    fetch,
    deps: {
      fetch,
      out: (line: string) => out.push(line),
      err: (line: string) => err.push(line),
      environment,
    },
  };
}

describe('call-cron: host scheduler calls each scheduled route over HTTP', () => {
  it.each(CRON_JOBS.map((job) => [job.name, job.vercelPath]))(
    '%s calls GET %s on the loopback listener with the cron secret as a bearer',
    async (name, path) => {
      const h = harness();
      await expect(callCronCli([name], h.deps)).resolves.toBe(0);
      expect(h.fetch).toHaveBeenCalledTimes(1);
      const [url, init] = h.fetch.mock.calls[0] as unknown as [
        string,
        { headers: Record<string, string>; signal: AbortSignal },
      ];
      expect(url).toBe(`http://127.0.0.1:3000${path}`);
      expect(init.headers).toEqual({ authorization: `Bearer ${SECRET}` });
      expect(init.signal).toBeInstanceOf(AbortSignal);
    },
  );

  it('uses PORT when set', async () => {
    const h = harness({ status: 200 }, { CRON_SECRET: SECRET, PORT: '8080' });
    await callCronCli(['drain'], h.deps);
    expect(h.fetch.mock.calls[0]).toEqual([
      'http://127.0.0.1:8080/api/v1/internal/jobs/drain',
      expect.anything(),
    ]);
  });

  it('keeps every call under the 300 s function limit', () => {
    expect(CALL_CRON_TIMEOUT_MS).toBeLessThan(300_000);
  });

  it('logs the status and summary on success and never prints the secret', async () => {
    const h = harness({ status: 200, body: '{"processed":2}' });
    await callCronCli(['comm-outbox'], h.deps);
    expect(h.out).toEqual([
      'cron call comm-outbox GET /api/v1/internal/cron/comm-outbox -> 200 {"processed":2}',
    ]);
    expect([...h.out, ...h.err].join('\n')).not.toContain(SECRET);
  });

  it.each([
    [401, 'cron secret refused'],
    [404, 'RELEASE.OPERATION.DISABLED'],
    [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
  ])(
    'exits 1 and logs the refusal when the route answers %i',
    async (status, body) => {
      const h = harness({ status, body });
      await expect(callCronCli(['audit-integrity'], h.deps)).resolves.toBe(1);
      expect(h.out).toEqual([]);
      expect(h.err[0]).toContain(`-> ${status} ${body}`);
    },
  );

  it('caps the echoed body so a large answer cannot flood the log', async () => {
    const h = harness({ status: 200, body: 'x'.repeat(5_000) });
    await callCronCli(['drain'], h.deps);
    expect(h.out[0].length).toBeLessThan(2_200);
  });

  it('exits 1 on a transport failure without the secret in the message', async () => {
    const h = harness(new Error('connect ECONNREFUSED 127.0.0.1:3000'));
    await expect(callCronCli(['drain'], h.deps)).resolves.toBe(1);
    expect(h.err).toEqual([
      'cron call drain failed: connect ECONNREFUSED 127.0.0.1:3000',
    ]);
  });

  it('reports a non-Error rejection as text', async () => {
    const h = harness();
    h.fetch.mockImplementationOnce(() => Promise.reject('aborted'));
    await expect(callCronCli(['drain'], h.deps)).resolves.toBe(1);
    expect(h.err).toEqual(['cron call drain failed: aborted']);
  });

  it('refuses without a request when CRON_SECRET is unset or empty', async () => {
    for (const environment of [{}, { CRON_SECRET: '' }]) {
      const h = harness({ status: 200 }, environment);
      await expect(callCronCli(['drain'], h.deps)).resolves.toBe(1);
      expect(h.fetch).not.toHaveBeenCalled();
      expect(h.err).toEqual([
        'cron call drain refused: CRON_SECRET is not set',
      ]);
    }
  });

  it.each(['0', '70000', 'abc', '1.5'])(
    'refuses without a request when PORT is %p',
    async (port) => {
      const h = harness({ status: 200 }, { CRON_SECRET: SECRET, PORT: port });
      await expect(callCronCli(['drain'], h.deps)).resolves.toBe(1);
      expect(h.fetch).not.toHaveBeenCalled();
    },
  );

  it('rejects a missing or unknown job before any request (usage, exit 2)', async () => {
    for (const argv of [[], ['no-such-job']]) {
      const h = harness();
      await expect(callCronCli(argv, h.deps)).resolves.toBe(2);
      expect(h.fetch).not.toHaveBeenCalled();
      expect(h.err[0]).toMatch(/^usage: call-cron <job>; known jobs: drain, /);
    }
  });
});
