import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo } from 'net';
import { join } from 'path';
import { firstSchoolHeaderPolicy } from '../graph-security-content-headers-policy-helper';
import { CapturePlan, Fetcher } from './response-policy-capture.helper';
import { ResponsePolicyEvidenceService } from './response-policy-evidence.service';
import { recordResponsePolicyCapture } from './response-policy-record.helper';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 79 FR-011 and Definition of Done: a capture of served responses is
 * appended to response_policy_evidence, and the release verdict is read back
 * from those rows. Responses come from a loopback server; the rows live in an
 * in-memory PostgreSQL built by the shipped migration (local conformance, not
 * deployed evidence).
 */
const BACKEND = join(__dirname, '../../..');
const RUNNER = join(BACKEND, 'src/queues/scale-pglite-runner.mjs');
const MIGRATION = readFileSync(
  join(
    BACKEND,
    '../supabase/migrations/20261110124450_79_security_content_control_plane.sql',
  ),
  'utf8',
);
const TABLE = MIGRATION.slice(
  MIGRATION.indexOf(
    'CREATE TABLE IF NOT EXISTS public.response_policy_evidence',
  ),
  MIGRATION.indexOf('--   sanitizer_policies  CONTROL_PLANE'),
);

type Step = { sql: string; values?: unknown[] };
type Row = Record<string, unknown>;

/** A Prisma stand-in that runs the two calls the service makes as SQL. */
function database() {
  const writes: Step[] = [];
  const run = (statement?: Step): Row[] => {
    const steps = [
      { sql: TABLE },
      ...writes,
      ...(statement ? [statement] : []),
    ];
    const out = JSON.parse(
      execFileSync(process.execPath, [RUNNER], {
        input: JSON.stringify(steps),
        cwd: BACKEND,
      }).toString(),
    ) as Array<{ rows?: Row[]; error?: string }>;
    const failed = out.find((r) => r.error);
    if (failed) throw new Error(failed.error);
    return out[out.length - 1].rows ?? [];
  };
  const delegate = {
    create: async ({ data }: { data: Row }) => {
      const names = Object.keys(data);
      const step = {
        sql: `INSERT INTO public.response_policy_evidence (${names.join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')})`,
        values: names.map((n) =>
          n === 'violations' ? JSON.stringify(data[n]) : data[n],
        ),
      };
      run(step);
      writes.push(step);
      return { id: 'row' };
    },
    findMany: async (args: {
      where: { artifact_id: string; environment: string };
      orderBy?: { result: 'asc' };
      take: number;
    }) =>
      run({
        sql: `SELECT response_kind, result FROM public.response_policy_evidence WHERE artifact_id = $1 AND environment = $2 ${args.orderBy ? 'ORDER BY result ASC' : ''} LIMIT ${args.take}`,
        values: [args.where.artifact_id, args.where.environment],
      }),
  };
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  Object.defineProperty(prisma, 'response_policy_evidence', {
    value: delegate,
  });
  const seed = (sql: string) => {
    writes.push({ sql });
  };
  return { service: new ResponsePolicyEvidenceService(prisma), run, seed };
}

const ORIGIN = 'https://portal.example.org';
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
const GOOD: Record<string, string> = {
  'content-security-policy': CSP,
  'cross-origin-embedder-policy': 'credentialless',
  'strict-transport-security': 'max-age=86400',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=()',
  'cache-control': 'no-store',
};
const STATUS: Record<string, number> = {
  '/': 200,
  '/missing': 404,
  '/probe-500': 500,
  '/assets/app.js': 200,
  '/sw.js': 200,
};

let server: Server;
let served: (path: string) => { status: number; headers: typeof GOOD };

beforeAll(async () => {
  server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const { status, headers } = served(req.url ?? '/');
    // The SQL runner blocks the event loop, so no socket is kept for reuse.
    res.shouldKeepAlive = false;
    res.writeHead(status, headers);
    res.end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
});
afterAll(() => new Promise((done) => server.close(done)));
beforeEach(() => {
  served = (path) => ({ status: STATUS[path], headers: GOOD });
});

/** The plan names https URLs; the request goes to the loopback server. */
const fetcher: Fetcher = async (url) => {
  const { port } = server.address() as AddressInfo;
  const res = await fetch(`http://127.0.0.1:${port}${new URL(url).pathname}`, {
    redirect: 'manual',
  });
  return { status: res.status, headers: Object.fromEntries(res.headers) };
};

const target = (
  kind: CapturePlan['targets'][number]['kind'],
  path: string,
) => ({
  kind,
  url: `${ORIGIN}${path}`,
  sensitive: kind === 'success',
});
const plan = (artifactId: string): CapturePlan => ({
  artifactId,
  environment: 'production',
  policy: firstSchoolHeaderPolicy('portal', 'production', []),
  targets: [
    target('success', '/'),
    target('client_error', '/missing'),
    target('server_error', '/probe-500'),
    target('static_asset', '/assets/app.js'),
    target('service_worker', '/sw.js'),
  ],
});
const NOW = new Date('2026-12-30T00:00:00Z');

jest.setTimeout(120_000);

describe('FR-011 capture is recorded and judged from the recorded rows', () => {
  it('admits an artifact whose five served responses conform', async () => {
    const db = database();
    const result = await recordResponsePolicyCapture(
      plan('dpl_good'),
      fetcher,
      db.service,
      NOW,
    );
    expect(result.artifactPasses).toBe(true);
    expect(result.report.outcome).toBe('pass');
    expect(
      db.run({
        sql: 'SELECT count(*)::int AS n FROM public.response_policy_evidence',
      }),
    ).toEqual([{ n: 5 }]);
  });

  it.each([
    [
      'a broad origin',
      { 'content-security-policy': `${CSP} https://*.example.net` },
      5,
    ],
    // The static asset is not sensitive, so a public cache is allowed there.
    ['no no-store', { 'cache-control': 'public' }, 4],
  ])('refuses an artifact served with %s', async (_label, over, failed) => {
    served = (path) => ({
      status: STATUS[path],
      headers: { ...GOOD, ...over },
    });
    const db = database();
    const result = await recordResponsePolicyCapture(
      plan('dpl_bad'),
      fetcher,
      db.service,
      NOW,
    );
    expect(result.artifactPasses).toBe(false);
    expect(
      db.run({
        sql: "SELECT count(*)::int AS n FROM public.response_policy_evidence WHERE result = 'fail'",
      }),
    ).toEqual([{ n: failed }]);
  });

  it('records a wrong status as a failure, not as a conforming response', async () => {
    served = () => ({ status: 200, headers: GOOD });
    const db = database();
    const result = await recordResponsePolicyCapture(
      plan('dpl_status'),
      fetcher,
      db.service,
      NOW,
    );
    expect(result.report.outcome).toBe('fail');
    expect(result.artifactPasses).toBe(false);
    expect(
      db.run({
        sql: "SELECT response_kind FROM public.response_policy_evidence WHERE result = 'fail' ORDER BY 1",
      }),
    ).toEqual([
      { response_kind: 'client_error' },
      { response_kind: 'server_error' },
    ]);
  });

  it('admits an API artifact from its three kinds', async () => {
    const db = database();
    const api = plan('dpl_api');
    const result = await recordResponsePolicyCapture(
      {
        ...api,
        policy: firstSchoolHeaderPolicy('api', 'production', []),
        targets: api.targets.slice(0, 3),
      },
      fetcher,
      db.service,
      NOW,
    );
    expect(result.artifactPasses).toBe(true);
  });

  it('keeps refusing when a failing row lies behind a full page of passes', async () => {
    const db = database();
    const insert = (result: string, n: number) =>
      `INSERT INTO public.response_policy_evidence (artifact_id, environment, url, status, response_kind, headers_digest, result, captured_at)
       SELECT 'dpl_many', 'production', 'u', 200, (ARRAY['success','client_error','server_error','static_asset','service_worker'])[1 + g % 5], repeat('a', 64), '${result}', now() FROM generate_series(1, ${n}) g`;
    db.seed(insert('pass', 90));
    await expect(
      db.service.artifactPasses('dpl_many', 'production'),
    ).resolves.toBe(true);
    db.seed(insert('pass', 60));
    db.seed(insert('fail', 1));
    await expect(
      db.service.artifactPasses('dpl_many', 'production'),
    ).resolves.toBe(false);
  });

  it.each([
    'http://portal.example.org/',
    'https://user:pw@portal.example.org/',
  ])(
    'records nothing for a target that is not a plain https URL: %s',
    async (url) => {
      const db = database();
      const bad = plan('dpl_url');
      bad.targets[0] = { ...bad.targets[0], url };
      await expect(
        recordResponsePolicyCapture(bad, fetcher, db.service, NOW),
      ).rejects.toThrow('Recorded evidence');
      expect(
        db.run({
          sql: 'SELECT count(*)::int AS n FROM public.response_policy_evidence',
        }),
      ).toEqual([{ n: 0 }]);
    },
  );
});

/** FR-011 local run: real loopback URLs, labelled `local`, never deployed evidence. */
describe('FR-011 recorded capture on a local run', () => {
  const localPlan = (artifactId: string): CapturePlan => {
    const { port } = server.address() as AddressInfo;
    const base = plan(artifactId);
    return {
      ...base,
      environment: 'local',
      policy: firstSchoolHeaderPolicy('portal', 'local', []),
      targets: base.targets.map((t) => ({
        ...t,
        url: `http://127.0.0.1:${port}${new URL(t.url).pathname}`,
      })),
    };
  };
  const direct: Fetcher = async (url) => {
    const res = await fetch(url, { redirect: 'manual' });
    return { status: res.status, headers: Object.fromEntries(res.headers) };
  };

  it('records loopback responses under `local` only', async () => {
    const db = database();
    const result = await recordResponsePolicyCapture(
      localPlan('dpl_local'),
      direct,
      db.service,
      NOW,
    );
    expect(result.artifactPasses).toBe(true);
    await expect(
      db.service.artifactPasses('dpl_local', 'production'),
    ).resolves.toBe(false);
  });

  it.each([
    [
      'a loopback URL labelled as deployed',
      'production',
      'http://127.0.0.1:9/',
    ],
    [
      'an https loopback URL labelled as deployed',
      'production',
      'https://localhost/',
    ],
    ['a deployed URL labelled local', 'local', 'https://portal.example.org/'],
    ['plain http off the machine', 'local', 'http://portal.example.org/'],
    ['a look-alike host', 'local', 'http://127.0.0.1.example.org/'],
    ['a query string', 'production', 'https://portal.example.org/?token=x'],
    ['a fragment', 'production', 'https://portal.example.org/#x'],
  ])('records nothing for %s', async (_label, environment, url) => {
    const db = database();
    const bad = { ...plan('dpl_refused'), environment };
    bad.targets = [{ ...bad.targets[0], url }];
    await expect(
      recordResponsePolicyCapture(bad, fetcher, db.service, NOW),
    ).rejects.toThrow('Recorded evidence');
    expect(
      db.run({
        sql: 'SELECT count(*)::int AS n FROM public.response_policy_evidence',
      }),
    ).toEqual([{ n: 0 }]);
  });
});
