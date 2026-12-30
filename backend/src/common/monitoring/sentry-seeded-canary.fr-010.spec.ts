/**
 * Feature 83 FR-010 / FR-011 (BP-CRASH-EVENT-001) - the seeded-canary test
 * FIRST_SCHOOL_PORTAL_V1 row 54 requires before scrubbed backend crash
 * reports may be enabled ("Scrubbed backend crash reports only, after the
 * seeded-canary test").
 *
 * Unique canary values (email, IPv4, IPv6, phone, bearer token, password,
 * learner name, cookie, authorization header) are seeded into a thrown
 * error's message and every place an SDK event can carry them: request, user,
 * contexts, extra, tags, transaction and breadcrumbs. The REAL @sentry/node
 * SDK runs with the REAL SentryService init options (beforeSend =
 * crashBeforeSend); only the transport is replaced, so the envelope the SDK
 * would put on the wire is captured in memory and no network is used.
 */
import { randomUUID } from 'crypto';
import * as Sentry from '@sentry/node';
import { SentryService } from './sentry.service';
import { crashBeforeSend } from './sentry-diagnostics-gate.helper';
import { diagnosticsProfileStore } from './diagnostics-profile.store';
import { DIAGNOSTICS_ADMISSION_ITEMS } from '../graph-provider-data-exchange-diagnostics-helper';
import { CrashCaptureGate } from '../../privacy-rights/crash-diagnostic.helper';
import type { TelemetryInventory } from '../../privacy-rights/telemetry-inventory.helper';

type SentryNode = typeof import('@sentry/node');

const mockEnvelopes: string[] = [];

jest.mock('@sentry/node', () => {
  const actual = jest.requireActual<SentryNode>('@sentry/node');
  return {
    ...actual,
    // Same options SentryService passes; only the transport is in-memory.
    init: (opts: Parameters<SentryNode['init']>[0]) =>
      actual.init({
        ...opts,
        transport: (transportOptions) =>
          actual.createTransport(transportOptions, (request) => {
            const body = request.body;
            mockEnvelopes.push(
              typeof body === 'string'
                ? body
                : Buffer.from(body).toString('utf8'),
            );
            return Promise.resolve({ statusCode: 200 });
          }),
      }),
  };
});

const DSN = 'https://publickey@o123.ingest.sentry.io/456';

const CANARY = {
  email: 'zq7canary.mail@leak-probe.example',
  ipv4: '203.0.113.177',
  ipv6: '2001:db8:c0de:beef::177',
  phone: '+254711987654',
  bearer: 'zq7BearerTokCanary9Q2x',
  password: 'zq7Pass!Canary#x7Z',
  learner: 'Zanele Zq7canarymbe',
  cookie: 'zq7ckvCanary4411',
  authorization: 'Basic enE3YXV0aENhbmFyeQ==',
} as const;
const ALL = Object.values(CANARY);
// Bytes of each canary that must not survive even when a value is split or
// re-encoded (lower-cased marker, distinctive fragments).
const FRAGMENTS = [
  ...ALL,
  'zq7',
  'leak-probe',
  '113.177',
  'c0de:beef',
  '711987654',
  'Zanele',
  'enE3YXV0aENhbmFyeQ',
];
/**
 * OL-05 remaining gap: path values that LOOK like route words. Each canary is
 * letters only, so a "lower-case route literal" heuristic would keep it; only
 * a template derived from the known route shapes drops it.
 */
const ROUTE_WORD_CANARY = {
  learnerSlug: 'zanelezqcanary',
  mixedCaseName: 'ThandoZqCanaryMbeki',
  unknownRoute: 'zqshadowroute',
  unknownValue: 'nomvulazqcanary',
} as const;
const ROUTE_WORD_CASES: ReadonlyArray<readonly [string, string, string]> = [
  [
    'lower-case learner-name segment of a known route',
    `GET /api/v1/learners/${ROUTE_WORD_CANARY.learnerSlug}/relationships`,
    'GET /api/v1/learners/:id/relationships',
  ],
  [
    'mixed-case learner name in a known route',
    `GET /api/v1/students/${ROUTE_WORD_CANARY.mixedCaseName}`,
    'GET /api/v1/students/:id',
  ],
  [
    'unknown route (letters-only segments)',
    `GET /api/v1/${ROUTE_WORD_CANARY.unknownRoute}/${ROUTE_WORD_CANARY.unknownValue}`,
    'GET /:unknown-route',
  ],
];
const ROUTE_WORD_FRAGMENTS = [
  ...Object.values(ROUTE_WORD_CANARY),
  'zanele',
  'thando',
  'nomvula',
  'shadowroute',
];
const SEEDED_MESSAGE = `crash for ${CANARY.learner} <${CANARY.email}> from ${CANARY.ipv4} / ${CANARY.ipv6} tel ${CANARY.phone} Authorization: Bearer ${CANARY.bearer} password=${CANARY.password} cookie=${CANARY.cookie}`;
const SEEDED_PATH = `/api/v1/learners/${encodeURIComponent(CANARY.email)}/${CANARY.ipv4}/${CANARY.ipv6}/${CANARY.phone}`;

const CRASH: TelemetryInventory = {
  kind: 'CRASH',
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: 'receipt:CRASH:canary',
  purpose: 'seeded-canary test',
  lawfulBasis: 'test',
  approvedFields: [],
  retentionPolicyRef: 'policy:test:v1',
  provider: 'sentry',
  residency: 'test',
  killSwitchKey: 'SENTRY_DSN',
  owner: 'OWNER-OPS-001',
};

function approveDiagnosticsProfile(): void {
  diagnosticsProfileStore.set({
    environment: process.env.NODE_ENV ?? 'development',
    provider: 'sentry',
    enabled: true,
    killSwitch: false,
    fieldAllowlist: [],
    sampling: 1,
    region: 'eu',
    retentionDays: 30,
    approvedBy: 'privacy-owner',
    admission: Object.fromEntries(
      DIAGNOSTICS_ADMISSION_ITEMS.map((k) => [k, `ev:${k}`]),
    ),
  });
}

function seededError(): Error {
  const err = new Error(SEEDED_MESSAGE);
  Object.assign(err, {
    password: CANARY.password,
    learnerName: CANARY.learner,
    headers: { authorization: CANARY.authorization, cookie: CANARY.cookie },
  });
  return err;
}

function expectNoCanary(serialized: string): void {
  const survivors = [...FRAGMENTS, ...ROUTE_WORD_FRAGMENTS].filter((f) =>
    serialized.toLowerCase().includes(f.toLowerCase()),
  );
  expect(survivors).toEqual([]);
}

/** A raw SDK-shaped event with every canary in every event field. */
function seededRawEvent(userId: string): Record<string, unknown> {
  return {
    event_id: 'c'.repeat(32),
    message: SEEDED_MESSAGE,
    platform: 'node',
    level: 'error',
    release: 'abcdef1',
    transaction: `GET ${SEEDED_PATH}`,
    exception: {
      values: [
        {
          type: 'Error',
          value: SEEDED_MESSAGE,
          stacktrace: {
            frames: [
              {
                filename: `/app/dist/main.js?token=${CANARY.bearer}`,
                function: 'handler',
                lineno: 1,
                colno: 2,
                vars: { password: CANARY.password, email: CANARY.email },
                context_line: SEEDED_MESSAGE,
              },
            ],
          },
        },
      ],
    },
    request: {
      url: `https://api.example${SEEDED_PATH}?email=${CANARY.email}`,
      method: 'POST',
      query_string: `phone=${CANARY.phone}`,
      cookies: { sb: CANARY.cookie },
      headers: {
        authorization: CANARY.authorization,
        cookie: `sb=${CANARY.cookie}`,
        'x-forwarded-for': `${CANARY.ipv4}, ${CANARY.ipv6}`,
      },
      data: { password: CANARY.password, learnerName: CANARY.learner },
      env: { REMOTE_ADDR: CANARY.ipv4 },
    },
    user: {
      id: userId,
      email: CANARY.email,
      ip_address: CANARY.ipv6,
      username: CANARY.learner,
      phone: CANARY.phone,
    },
    contexts: {
      learner: { name: CANARY.learner, phone: CANARY.phone },
      auth: { bearer: CANARY.bearer, password: CANARY.password },
      os: { name: CANARY.learner, rooted: true },
    },
    extra: {
      password: CANARY.password,
      learnerName: CANARY.learner,
      authorization: CANARY.authorization,
      cookie: CANARY.cookie,
    },
    tags: { email: CANARY.email, ip: CANARY.ipv4, learner: CANARY.learner },
    breadcrumbs: [
      { category: 'http', message: SEEDED_MESSAGE, data: { ...CANARY } },
    ],
    fingerprint: [CANARY.email],
    server_name: CANARY.ipv4,
    modules: { [CANARY.learner]: '1.0.0' },
  };
}

describe('BP-CRASH-EVENT-001 FR-010 seeded-canary test (FIRST_SCHOOL_PORTAL_V1 row 54)', () => {
  const origDsn = process.env.SENTRY_DSN;
  beforeEach(() => {
    mockEnvelopes.length = 0;
    process.env.SENTRY_DSN = DSN;
    approveDiagnosticsProfile();
  });
  afterEach(async () => {
    diagnosticsProfileStore.set(null);
    await Sentry.close(2000);
  });
  afterAll(() => {
    if (origDsn === undefined) delete process.env.SENTRY_DSN;
    else process.env.SENTRY_DSN = origDsn;
  });

  it('BP-CRASH-EVENT-001 FR-010 seeded canaries in message, request, user, contexts, extra, tags, transaction and breadcrumbs: the real beforeSend scrub path keeps no canary byte', () => {
    const userId = randomUUID();
    const beforeSend = crashBeforeSend(new CrashCaptureGate([CRASH], () => {}));
    const out = beforeSend(seededRawEvent(userId));
    // Non-vacuous: the event is admitted and still diagnosable.
    expect(out).not.toBeNull();
    const text = JSON.stringify(out);
    expect(text).toContain('handler');
    expect((out as { user?: unknown }).user).toEqual({ id: userId });
    // No known route has this shape, so the whole path collapses.
    expect((out as { transaction?: unknown }).transaction).toBe(
      'GET /:unknown-route',
    );
    expectNoCanary(text);
  });

  it('BP-CRASH-EVENT-001 FR-010 seeded canaries through the real @sentry/node SDK and SentryService init: the captured wire envelope keeps no canary byte', async () => {
    const svc = new SentryService([CRASH]);
    await svc.init();
    expect(svc.isInitialised).toBe(true);
    const userId = randomUUID();

    Sentry.withScope((scope) => {
      scope.setUser({
        id: userId,
        email: CANARY.email,
        ip_address: CANARY.ipv4,
        username: CANARY.learner,
      });
      scope.setContext('learner', {
        name: CANARY.learner,
        phone: CANARY.phone,
      });
      scope.setContext('auth', {
        bearer: CANARY.bearer,
        password: CANARY.password,
      });
      scope.setExtras({
        password: CANARY.password,
        learnerName: CANARY.learner,
        authorization: CANARY.authorization,
        cookie: CANARY.cookie,
      });
      scope.setTag('email', CANARY.email);
      scope.setTag('ip', CANARY.ipv6);
      scope.setTransactionName(`GET ${SEEDED_PATH}`);
      scope.setFingerprint([CANARY.email]);
      scope.addBreadcrumb({ message: SEEDED_MESSAGE, data: { ...CANARY } });
      scope.setSDKProcessingMetadata({
        normalizedRequest: {
          url: `https://api.example${SEEDED_PATH}?email=${CANARY.email}`,
          method: 'POST',
          query_string: `phone=${CANARY.phone}`,
          cookies: { sb: CANARY.cookie },
          headers: {
            authorization: CANARY.authorization,
            cookie: `sb=${CANARY.cookie}`,
            'x-forwarded-for': CANARY.ipv4,
          },
          data: { password: CANARY.password },
        },
      });
      Sentry.captureException(seededError());
    });
    // The service path too: extras values never reach the SDK.
    svc.captureException(seededError(), {
      requestId: randomUUID(),
      password: CANARY.password,
      learnerName: CANARY.learner,
    });
    await Sentry.flush(2000);

    // Non-vacuous: both crashes were sent, each as one error event.
    expect(mockEnvelopes).toHaveLength(2);
    for (const envelope of mockEnvelopes) {
      expect(envelope).toContain('"type":"event"');
      expect(envelope).toContain('"exception"');
      expectNoCanary(envelope);
    }
  });
  it.each(ROUTE_WORD_CASES)(
    'BP-CRASH-EVENT-001 FR-010 OL-05 %s: the template comes from the known route shapes and the value never survives',
    (_label, transaction, template) => {
      const beforeSend = crashBeforeSend(
        new CrashCaptureGate([CRASH], () => {}),
      );
      const out = beforeSend({
        ...seededRawEvent(randomUUID()),
        transaction,
      });
      expect(out).not.toBeNull();
      expect((out as { transaction?: unknown }).transaction).toBe(template);
      expectNoCanary(JSON.stringify(out));
    },
  );

  it('BP-CRASH-EVENT-001 FR-010 OL-05 route-word canaries as SDK transaction names: the wire envelope keeps none of them', async () => {
    const svc = new SentryService([CRASH]);
    await svc.init();
    for (const [, transaction] of ROUTE_WORD_CASES) {
      Sentry.withScope((scope) => {
        scope.setTransactionName(transaction);
        Sentry.captureException(new Error('route-word canary'));
      });
    }
    await Sentry.flush(2000);
    expect(mockEnvelopes).toHaveLength(ROUTE_WORD_CASES.length);
    const templates = mockEnvelopes.map(
      (e) => /"transaction":"([^"]*)"/.exec(e)?.[1],
    );
    expect(templates).toEqual(ROUTE_WORD_CASES.map(([, , t]) => t));
    for (const envelope of mockEnvelopes) expectNoCanary(envelope);
  });
});
