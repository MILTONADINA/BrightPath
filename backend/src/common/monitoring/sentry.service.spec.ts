/**
 * Feature 83 FR-010 / FR-011 / US-83.4 (BP-CRASH-EVENT-001) - backend crash
 * diagnostics are gated by the CRASH inventory, minimised at the source and
 * stopped by consent withdrawal. Written for the integrator; not run here.
 */
import { randomUUID } from 'crypto';
import { SentryService } from './sentry.service';
import type { TelemetryInventory } from '../../privacy-rights/telemetry-inventory.helper';
import { DIAGNOSTICS_ADMISSION_ITEMS } from '../graph-provider-data-exchange-diagnostics-helper';
import { diagnosticsProfileStore } from './diagnostics-profile.store';

const mockSentry = {
  init: jest.fn(),
  httpIntegration: jest.fn().mockReturnValue({ name: 'Http' }),
  captureException: jest.fn(),
  withScope: jest.fn((cb: (scope: { setTag: jest.Mock }) => void) =>
    cb(mockScope),
  ),
  setUser: jest.fn(),
  setTag: jest.fn(),
};
const mockScope = { setTag: jest.fn() };
jest.mock('@sentry/node', () => mockSentry, { virtual: true });

const DSN = 'https://examplekey@o123.ingest.sentry.io/456';

const approved = (
  kind: TelemetryInventory['kind'],
  killSwitchKey: string,
): TelemetryInventory => ({
  kind,
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: `receipt:${kind}:1`,
  purpose: 'test',
  lawfulBasis: 'test',
  approvedFields: [],
  retentionPolicyRef: 'policy:test:v1',
  provider: 'sentry',
  residency: 'test',
  killSwitchKey,
  owner: 'OWNER-OPS-001',
});
const CRASH = approved('CRASH', 'SENTRY_DSN');
const OPERATIONAL = approved('OPERATIONAL', 'SENTRY_DSN');

function beforeSendOf(): (e: Record<string, unknown>) => unknown {
  return mockSentry.init.mock.calls[0][0].beforeSend;
}

const ERR = Object.assign(new Error('secret=hunter2 for a@b.com'), {
  stack:
    'Error: secret=hunter2 for a@b.com\n    at handler (/app/dist/grades.service.js:10:5)',
});

describe('SentryService', () => {
  const origDsn = process.env.SENTRY_DSN;
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.SENTRY_DSN;
  });
  afterAll(() => {
    if (origDsn === undefined) delete process.env.SENTRY_DSN;
    else process.env.SENTRY_DSN = origDsn;
  });

  describe('FR-010 / FR-011 kill switch and inventory gate', () => {
    it('stays off without a DSN', async () => {
      const svc = new SentryService([CRASH]);
      await svc.init();
      expect(svc.isInitialised).toBe(false);
      expect(mockSentry.init).not.toHaveBeenCalled();
    });

    it.each(['https://***REMOVED***', '<your-dsn>'])(
      'stays off with a placeholder DSN %s',
      async (dsn) => {
        process.env.SENTRY_DSN = dsn;
        const svc = new SentryService([CRASH]);
        await svc.init();
        expect(svc.isInitialised).toBe(false);
      },
    );

    it('stays off with the release manifest (CRASH row is DRAFT)', async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService();
      await svc.init();
      expect(svc.isInitialised).toBe(false);
      expect(mockSentry.init).not.toHaveBeenCalled();
    });

    it('FR-011 an approved OPERATIONAL inventory is never borrowed for crashes', async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([OPERATIONAL]);
      await svc.init();
      svc.captureException(ERR);
      expect(mockSentry.init).not.toHaveBeenCalled();
      expect(mockSentry.captureException).not.toHaveBeenCalled();
      expect(svc.pendingCount).toBe(0);
    });

    it('initialises with traces, breadcrumbs, default PII and replay off', async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      await svc.onModuleInit();
      expect(svc.isInitialised).toBe(true);
      const opts = mockSentry.init.mock.calls[0][0];
      expect(opts).toEqual(
        expect.objectContaining({
          dsn: DSN,
          tracesSampleRate: 0,
          sendDefaultPii: false,
          maxBreadcrumbs: 0,
        }),
      );
      expect(Object.keys(opts)).not.toContain('replaysSessionSampleRate');
      expect(mockSentry.httpIntegration).toHaveBeenCalledWith({
        tracing: false,
      });
      expect(opts.beforeBreadcrumb()).toBeNull();
      expect(opts.beforeSendTransaction()).toBeNull();
    });

    it('removing the DSN after init stops every event (kill switch)', async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      await svc.init();
      delete process.env.SENTRY_DSN;
      expect(beforeSendOf()({ exception: { values: [] } })).toBeNull();
      svc.captureException(ERR);
      expect(mockSentry.captureException).not.toHaveBeenCalled();
    });

    it('degrades when @sentry/node init throws', async () => {
      process.env.SENTRY_DSN = DSN;
      mockSentry.init.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      const svc = new SentryService([CRASH]);
      await expect(svc.init()).resolves.toBeUndefined();
      expect(svc.isInitialised).toBe(false);
    });
  });

  describe('FR-010 / US-83.4 minimisation at the source', () => {
    let svc: SentryService;
    beforeEach(async () => {
      process.env.SENTRY_DSN = DSN;
      // Stage-3 composition: the feature-74 diagnostics profile gate runs
      // before the feature-83 crash gate, so an approved profile is required.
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
      svc = new SentryService([CRASH]);
      await svc.init();
    });
    afterEach(() => diagnosticsProfileStore.set(null));

    it('seeded credentials, content, child data, screenshots and breadcrumbs never leave', () => {
      const userId = randomUUID();
      const out = beforeSendOf()({
        event_id: 'a'.repeat(32),
        message: 'password=hunter2',
        exception: {
          values: [
            {
              type: 'TypeError',
              value: 'Jane Doe +254700000000',
              stacktrace: {
                frames: [
                  {
                    filename: '/app/x.js?token=abc',
                    function: 'f',
                    lineno: 1,
                    colno: 2,
                    vars: { pin: '1234' },
                  },
                ],
              },
            },
          ],
        },
        request: { headers: { cookie: 'sb=1' }, url: '/students/42?x=1' },
        breadcrumbs: [{ message: 'clicked' }],
        attachments: [{ filename: 'screenshot.png' }],
        contexts: { child: { name: 'Jane' } },
        user: { id: userId, email: 'a@b.com', ip_address: '1.2.3.4' },
        transaction: '/students/42',
        release: 'abcdef1',
      }) as Record<string, unknown>;
      const text = JSON.stringify(out);
      for (const canary of [
        'hunter2',
        'Jane',
        '254700000000',
        'cookie',
        'clicked',
        'screenshot',
        'a@b.com',
        '1.2.3.4',
        'token=abc',
        '1234',
      ]) {
        expect(text).not.toContain(canary);
      }
      expect(out.user).toEqual({ id: userId });
      expect(out.transaction).toBe('/students/:id');
      expect(out.release).toBe('abcdef1');
    });

    it('captureException never hands extras values to the SDK', () => {
      const requestId = randomUUID();
      svc.captureException(ERR, {
        url: '/x',
        method: 'GET',
        statusCode: 500,
        requestId,
      });
      expect(mockScope.setTag).toHaveBeenCalledWith('request_id', requestId);
      expect(mockSentry.captureException).toHaveBeenCalledWith(ERR);
      expect(JSON.stringify(mockScope.setTag.mock.calls)).not.toContain('/x');
    });

    it('a non-opaque requestId is not tagged', () => {
      svc.captureException(ERR, { requestId: 'req-1' });
      expect(mockSentry.withScope).not.toHaveBeenCalled();
      expect(mockSentry.captureException).toHaveBeenCalledWith(ERR);
    });

    it('swallows SDK errors', () => {
      mockSentry.captureException.mockImplementationOnce(() => {
        throw new Error('x');
      });
      expect(() => svc.captureException(ERR)).not.toThrow();
      mockSentry.setUser.mockImplementationOnce(() => {
        throw new Error('x');
      });
      expect(() => svc.setUser(randomUUID())).not.toThrow();
    });
  });

  describe('FR-011 / US-83.4 canaries and consent withdrawal', () => {
    it.each(['studentGrade', 'healthNote', 'deviceFingerprint', 'sourceMap'])(
      'denies a %s canary at collection',
      async (field) => {
        process.env.SENTRY_DSN = DSN;
        const svc = new SentryService([CRASH]);
        await svc.init();
        expect(
          beforeSendOf()({
            exception: { values: [] },
            extra: { [field]: 'x' },
          }),
        ).toBeNull();
        svc.captureException(ERR, { [field]: 'x' });
        expect(mockSentry.captureException).not.toHaveBeenCalled();
      },
    );

    it('denies a source-map frame', async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      await svc.init();
      const event = {
        exception: {
          values: [
            {
              type: 'Error',
              stacktrace: { frames: [{ filename: '/app/main.js.map' }] },
            },
          ],
        },
      };
      expect(beforeSendOf()(event)).toBeNull();
    });

    it("withdrawal drops that subject's queued crashes immediately and refuses new ones", async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      const withdrawn = randomUUID();
      const other = randomUUID();
      svc.captureException(ERR, undefined, withdrawn);
      svc.captureException(ERR, undefined, other);
      expect(svc.pendingCount).toBe(2);
      expect(svc.onConsentWithdrawn(withdrawn)).toBe(1);
      expect(svc.pendingCount).toBe(1);
      await svc.init();
      expect(mockSentry.captureException).toHaveBeenCalledTimes(1);
      svc.captureException(ERR, undefined, withdrawn);
      expect(mockSentry.captureException).toHaveBeenCalledTimes(1);
      expect(
        beforeSendOf()({ exception: { values: [] }, user: { id: withdrawn } }),
      ).toBeNull();
    });

    it('a withdrawal with a non-opaque subject id drops the whole queue', () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      svc.captureException(ERR, undefined, randomUUID());
      svc.captureException(ERR);
      expect(svc.onConsentWithdrawn('jane@example.com')).toBe(2);
      expect(svc.pendingCount).toBe(0);
    });

    it('the pending queue is bounded', () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      for (let i = 0; i < 80; i += 1) svc.captureException(ERR);
      expect(svc.pendingCount).toBe(50);
    });

    it('a withdrawn-subject cache overflow fails closed for every crash', () => {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { SentryService: Fresh } =
          require('./sentry.service') as typeof import('./sentry.service');
        process.env.SENTRY_DSN = DSN;
        const svc = new Fresh([CRASH]);
        for (let i = 0; i <= 10_000; i += 1)
          svc.onConsentWithdrawn(randomUUID());
        svc.captureException(ERR);
        expect(svc.pendingCount).toBe(1);
        expect(svc.onConsentWithdrawn(randomUUID())).toBe(1);
      });
    });
  });

  describe('setUser / clearUser', () => {
    it('are no-ops before init', () => {
      const svc = new SentryService([CRASH]);
      svc.setUser(randomUUID(), randomUUID());
      svc.clearUser();
      expect(mockSentry.setUser).not.toHaveBeenCalled();
    });

    it('set the opaque user id and tenant tag after init', async () => {
      process.env.SENTRY_DSN = DSN;
      const svc = new SentryService([CRASH]);
      await svc.init();
      const [u, t] = [randomUUID(), randomUUID()];
      svc.setUser(u, t);
      svc.clearUser();
      expect(mockSentry.setUser).toHaveBeenNthCalledWith(1, { id: u });
      expect(mockSentry.setTag).toHaveBeenCalledWith('tenant_id', t);
      expect(mockSentry.setUser).toHaveBeenNthCalledWith(2, null);
    });
  });
});
