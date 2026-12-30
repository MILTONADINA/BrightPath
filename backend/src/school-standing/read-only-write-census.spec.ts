// INV-VERIFY-024-CLASS: Enumerates every production source to prove only the listed files consult the school standing, which no single call can show.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { readModuleGraph } from '../release-artifact/release-artifact-graph';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ALLOW_PASSWORD_CHANGE_KEY } from '../auth/allow-password-change.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from '../auth/allow-without-mfa.decorator';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { machineRouteClass } from '../common/machine-route.helper';
import { TertiaryFeaturePhoneService } from '../attendance/tertiary-feature-phone.service';
import { LmsVideoWebhookService } from '../integrations/lms-video-webhook.service';
import { sandboxCallbackMac } from '../integrations/lms-video-webhook.helper';
import { decideGate } from '../common/graph-workflow-files-offline-jobs-policy-helper';
import { gatherGateFacts } from '../queues/job-gate.helper';
import { QUEUE_NAMES } from '../queues/queue.constants';
import {
  account,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { SchoolReadOnlyGuard } from './school-read-only.guard';
import { ALLOW_WHILE_READ_ONLY_KEY } from './school-standing.decorator';
import { SchoolStanding } from './school-standing.service';

// The mounted module graph, as machine-routes.http.spec.ts reads it: a walk of
// *.controller.ts files misses controllers declared elsewhere. No env files.
const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  FRONTEND_URL: 'http://localhost:8080',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'census-test-service-role',
  SUPABASE_JWT_SECRET: 'census-test-user-jwt-secret-32-characters',
  ENCRYPTION_KEY: 'census-test-encryption-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'census-test-cursor-secret-32-characters',
});
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');

const SRC = join(__dirname, '..');

function controllerFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(full);
    return entry.name.endsWith('.controller.ts') ? [full] : [];
  });
}

/** Both sources: the graph holds controllers declared outside *.controller.ts,
 * the files hold controllers this environment does not mount. */
function controllers(): object[] {
  const files = controllerFiles(SRC).flatMap((file) =>
    Object.values(
      jest.requireActual<Record<string, unknown>>(
        `../${relative(SRC, file).replace(/\.ts$/, '')}`,
      ),
    ),
  );
  return [
    ...new Set([...readModuleGraph(AppModule).controllers, ...files]),
  ].filter((value): value is { prototype: object } => {
    return typeof value === 'function';
  });
}

const handlers = new Map<string, { controller: object; handler: object }>();

/** Routes the standing guard cannot judge from a signed-in principal. */
function discover(): { unsigned: string[]; exempt: string[] } {
  const unsigned: string[] = [];
  const exempt: string[] = [];
  for (const exported of controllers() as { prototype: object }[]) {
    const prefix: unknown = Reflect.getMetadata(PATH_METADATA, exported);
    if (typeof prefix !== 'string') continue;
    for (const name of Object.getOwnPropertyNames(exported.prototype)) {
      const handler: unknown = Object.getOwnPropertyDescriptor(
        exported.prototype,
        name,
      )?.value;
      if (typeof handler !== 'function') continue;
      const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
      if (typeof method !== 'number') continue;
      const marked = (key: string) =>
        Reflect.getMetadata(key, handler) === true ||
        Reflect.getMetadata(key, exported) === true;
      const machine = machineRouteClass(exported, handler);
      const path = [prefix, Reflect.getMetadata(PATH_METADATA, handler)]
        .map((part) => String(part).replace(/^\/+|\/+$/g, ''))
        .filter(Boolean)
        .join('/');
      const route = `${RequestMethod[method]} /${path}`;
      const writes = !['GET', 'HEAD', 'OPTIONS'].includes(
        RequestMethod[method],
      );
      handlers.set(route, { controller: exported, handler });
      if (machine) unsigned.push(route);
      else if (marked(IS_PUBLIC_KEY)) {
        if (writes) unsigned.push(route);
      } else if (
        writes &&
        (marked(ALLOW_WITHOUT_MFA_KEY) ||
          marked(ALLOW_PASSWORD_CHANGE_KEY) ||
          marked(ALLOW_WHILE_READ_ONLY_KEY))
      )
        exempt.push(route);
    }
  }
  return { unsigned: unsigned.sort(), exempt: exempt.sort() };
}

/** Stopped for a read-only school: refused after provider authentication here,
 * or held by the unattended sender (read-only-notices.spec.ts). */
const STOPPED = [
  // Attendance check-in evidence: refused after provider authentication.
  'POST /integrations/:provider/attendance',
  // Participation evidence: refused after the signature, before the write.
  'POST /integrations/video/webhooks/:accountRef',
  // The job gate follows the school standing (queues/job-gate.standing.spec.ts).
  'GET /internal/jobs/drain',
  // Outbound school notices: the held school's rows are not selected.
  'GET /internal/cron/admissions-notice-relay',
  'GET /internal/cron/comm-outbox',
  'GET /internal/cron/tertiary-notice-dispatch',
  // New scheduled school work.
  'GET /internal/cron/asset-stock-advisories',
];

const MONEY = 'records a payment or settlement already made';
const EFFECT = "records a provider's report about an effect already sent";

/** Keeps running for a read-only school (INV-AUTHZ-563), with the reason. */
const KEPT: Readonly<Record<string, string>> = {
  'POST /internal/mobile-money/settle': MONEY,
  'POST /internal/stripe/apply-financial-effect': MONEY,
  'POST /payments/providers/:operationId/callbacks': MONEY,
  'POST /integrations/callbacks/:providerOperation': EFFECT,
  'POST /internal/communication/provider-callback/:provider': EFFECT,
  'POST /internal/files/:id/scan-result': 'accepts a file-scan result',
  'GET /internal/cron/principal-exit-fence': 'security: ends access of leavers',
  'GET /internal/cron/file-purge': 'retention',
  'GET /internal/cron/comm-evidence-expiry': 'retention',
  'GET /internal/jobs/retention-purge': 'retention',
  'POST /internal/files/cleanup': 'cleanup',
  'GET /internal/cron/payment-cleanup': 'cleanup',
  'GET /internal/cron/admissions-offer-expiry': 'expiry of lapsed offers',
  'GET /internal/cron/alumni-invitation-expiry': 'expiry of lapsed links',
  'GET /internal/jobs/effect-reconcile': 'reconciliation',
  'GET /internal/jobs/schedule-tick': 'platform schedules only, no school',
  'GET /internal/webhooks/drain':
    "delivers events that already happened to the school's own systems",
  'POST /auth/setup/complete': 'completes an earlier invitation (ceremony)',
  'POST /auth/web-session/setup/complete':
    'completes an earlier invitation (ceremony)',
};

const ACCOUNT_CEREMONY =
  "acts on the caller's own credential or session, not on a school record";
const PRE_TENANT =
  'works before a school exists or creates a new one; it cannot change an existing school';

/** Cannot change a school's records, with the reason. */
const NO_SCHOOL_DATA: Readonly<Record<string, string>> = {
  'GET /internal/cron/audit-integrity':
    'writes verification evidence about the audit chain, no school record',
  'GET /internal/cron/cohort-export-generate':
    'produces the export artefacts a school asked for, which read-only keeps',
  'GET /internal/cron/comm-signals': 'returns aggregate ages only',
  'GET /internal/cron/event-feed-retention':
    'removes expired transport copies; the records they describe stay',
  'GET /internal/cron/subscription-lifecycle':
    'moves paid subscription states; a read-only trial school holds none',
  'POST /internal/auth-hooks/login-attempt': ACCOUNT_CEREMONY,
  'POST /internal/stripe/reconcile-subscription':
    "the school's own platform billing, which is how a school reopens",
  'POST /internal/stripe/reserve-subscription':
    "the school's own platform billing, which is how a school reopens",
  'POST /auth/native/session/revoke': ACCOUNT_CEREMONY,
  'POST /auth/oauth/callback': ACCOUNT_CEREMONY,
  'POST /auth/oauth/start': ACCOUNT_CEREMONY,
  'POST /auth/passkeys/authentication/options': ACCOUNT_CEREMONY,
  'POST /auth/passkeys/authentication/verify': ACCOUNT_CEREMONY,
  'POST /auth/recovery/complete': ACCOUNT_CEREMONY,
  'POST /auth/recovery/request': ACCOUNT_CEREMONY,
  'POST /auth/signup-intents/send-resume': PRE_TENANT,
  'POST /auth/username/lookup-email': 'reads one address for a sign-in form',
  'POST /auth/verification/generate': PRE_TENANT,
  'POST /auth/verification/resend': PRE_TENANT,
  'POST /auth/verification/verify': PRE_TENANT,
  'POST /auth/web-session/login': ACCOUNT_CEREMONY,
  'POST /auth/web-session/logout': ACCOUNT_CEREMONY,
  'POST /auth/web-session/provider/callback': ACCOUNT_CEREMONY,
  'POST /auth/web-session/provider/start': ACCOUNT_CEREMONY,
  'POST /auth/web-session/recovery/complete': ACCOUNT_CEREMONY,
  'POST /auth/web-session/recovery/start': ACCOUNT_CEREMONY,
  'POST /auth/web-session/refresh': ACCOUNT_CEREMONY,
  'POST /contact': 'public intake that is always refused in release 1',
  'POST /public/leads': 'public intake that is always refused in release 1',
  'POST /logs/errors': 'client error telemetry, not a school record',
  'POST /onboarding/invitation/preview': 'reads one invitation by its token',
  'POST /practice/signup/bootstrap': PRE_TENANT,
  'POST /practice/signup/confirm': PRE_TENANT,
  'POST /practice/signup/register': PRE_TENANT,
  'POST /practice/signup/school': PRE_TENANT,
};

/** Signed-in writes the guard lets a read-only school make: the account's own
 * session, factor and password ceremonies, and one permission read. */
const EXEMPT_CEREMONIES: readonly string[] = [
  'POST /auth/mfa/challenge',
  'POST /auth/mfa/enroll',
  'POST /auth/mfa/remove',
  'POST /auth/mfa/replace',
  'POST /auth/native/session/bind',
  'POST /auth/native/session/logout',
  'POST /auth/passkeys/registration/options',
  'POST /auth/passkeys/registration/verify',
  'POST /auth/permissions/check',
  'POST /auth/session/login',
  'POST /auth/web-session/elevate',
  'POST /auth/web-session/mfa/challenge',
  'POST /auth/web-session/mfa/enroll',
  'POST /auth/web-session/mfa/replace',
  'POST /auth/web-session/mfa/verify',
  'POST /gdpr/me/data-export',
  'POST /identity/invitations/accept',
  'POST /security/2fa/verify',
  'POST /security/mfa/:userId/verify',
  'POST /security/sessions/me/terminate-all',
  'POST /users/me/password-changed',
];

/** A standing for which the school named by `scope` is past its trial. */
function pastTrial() {
  return new SchoolStanding(
    {
      $queryRaw: ((statement: { text?: string }) =>
        Promise.resolve(
          String(statement.text).includes('SELECT school_id')
            ? [{ school_id: scope.schoolId }]
            : [account()],
        )) as never,
    },
    { assertPractice: () => undefined },
    { now: () => account().endsAt },
  );
}

function guarded(route: string, user?: { tenant_id: string }) {
  const found = handlers.get(route);
  if (!found) throw new Error(`unknown route ${route}`);
  const method = route.split(' ')[0];
  const request = { method, user, headers: {} };
  return new SchoolReadOnlyGuard(
    new Reflector(),
    {} as never,
    pastTrial(),
  ).canActivate({
    getHandler: () => found.handler,
    getClass: () => found.controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as never);
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /(?<!\.spec|\.spec-helper)\.ts$/.test(entry.name) ? [full] : [];
  });
}

/** Every file outside the standing's own folders that consults the standing. */
const CONSULTS_STANDING = [
  'admissions/admissions-outbox-relay.service.ts',
  'assets/journeys/asj-advisories.job.ts',
  'attendance/tertiary-feature-phone.service.ts',
  'attendance/tertiary-notice-dispatch.service.ts',
  // Ledger BM-262 (PROVISIONAL): the request boundary for a provisioned
  // school with no paid row, which was refused before; no job or callback.
  'common/guards/subscription.guard.ts',
  'communication/outbox/comm-outbox-worker.service.ts',
  'integrations/lms-video-webhook.service.ts',
  'queues/job-drain-run.helper.ts',
  'queues/job-drain.service.ts',
  'queues/job-gate.helper.ts',
  // Creating a school opens its trial; it holds nothing back.
  'school-signup/school-signup-trial.helper.ts',
];

describe('INV-AUTHZ-563 routes that keep working for a read-only school', () => {
  discover();

  it.each(Object.keys(KEPT))(
    'admits %s past the global boundary',
    async (r) => {
      await expect(guarded(r)).resolves.toBe(true);
    },
  );

  it('lets no retention, money, scan or ceremony path read the standing', () => {
    const own = /^(school-standing|signup-integration|tenancy-lifecycle)\//;
    const found = sources(SRC)
      .filter((file) =>
        /school-standing\.service|writeBlockedTenants|requireSystemWrite|requireTrialWrite|readTrialAccount|trial-lifecycle-state|trial-lifecycle\.service/.test(
          readFileSync(file, 'utf8'),
        ),
      )
      .map((file) => relative(SRC, file))
      .filter((file) => !own.test(file))
      .sort();
    expect(found).toEqual(CONSULTS_STANDING);
  });

  it('accepts an invitation and refuses issuing one', async () => {
    const user = { tenant_id: scope.tenantId };
    await expect(
      guarded('POST /identity/invitations/accept', user),
    ).resolves.toBe(true);
    await expect(
      guarded('POST /identity/invitations', user),
    ).rejects.toMatchObject({ response: { code: 'SUBSCRIPTION.INACTIVE' } });
  });
});

/** A payment callback or platform job by where the code mounts it. */
const PAYMENT_OR_HOUSEKEEPING =
  /^(GET|POST) \/(internal\/(cron|jobs|files|mobile-money|stripe|webhooks|communication)\/|payments\/providers\/|integrations\/callbacks\/)/;

describe('INV-AUTHZ-563 payment callbacks and platform jobs of a read-only school', () => {
  const running = discover().unsigned.filter(
    (route) => PAYMENT_OR_HOUSEKEEPING.test(route) && !STOPPED.includes(route),
  );

  it('lists them from the mounted and declared controllers', () => {
    expect(running).toEqual([
      'GET /internal/cron/admissions-offer-expiry',
      'GET /internal/cron/alumni-invitation-expiry',
      'GET /internal/cron/audit-integrity',
      'GET /internal/cron/cohort-export-generate',
      'GET /internal/cron/comm-evidence-expiry',
      'GET /internal/cron/comm-signals',
      'GET /internal/cron/event-feed-retention',
      'GET /internal/cron/file-purge',
      'GET /internal/cron/payment-cleanup',
      'GET /internal/cron/principal-exit-fence',
      'GET /internal/cron/subscription-lifecycle',
      'GET /internal/jobs/effect-reconcile',
      'GET /internal/jobs/retention-purge',
      'GET /internal/jobs/schedule-tick',
      'GET /internal/webhooks/drain',
      'POST /integrations/callbacks/:providerOperation',
      'POST /internal/communication/provider-callback/:provider',
      'POST /internal/files/:id/scan-result',
      'POST /internal/files/cleanup',
      'POST /internal/mobile-money/settle',
      'POST /internal/stripe/apply-financial-effect',
      'POST /internal/stripe/reconcile-subscription',
      'POST /internal/stripe/reserve-subscription',
      'POST /payments/providers/:operationId/callbacks',
    ]);
  });

  // No signed-in user, as the provider or the scheduler calls it.
  it.each(running)('%s still runs', async (route) => {
    await expect(guarded(route)).resolves.toBe(true);
  });
});

describe('INV-AUTHZ-559 census of writes without a signed-in user', () => {
  const found = discover();

  it('names every such route exactly once', () => {
    const listed = [
      ...STOPPED,
      ...Object.keys(KEPT),
      ...Object.keys(NO_SCHOOL_DATA),
    ].sort();
    expect(listed).toEqual(found.unsigned);
  });

  it('names every signed-in write that skips the read-only check', () => {
    expect(found.exempt).toEqual(EXEMPT_CEREMONIES);
  });
});

describe('INV-AUTHZ-559 provider writes for a read-only school', () => {
  const ended = account().endsAt;
  const standingAt = (at: Date) =>
    new SchoolStanding(
      {
        $queryRaw: ((statement: { text?: string; values: unknown[] }) => {
          const known = statement.values.includes(scope.tenantId);
          if (String(statement.text).includes('SELECT school_id'))
            return Promise.resolve(
              known ? [{ school_id: scope.schoolId }] : [],
            );
          return Promise.resolve(known ? [account()] : []);
        }) as never,
      },
      { assertPractice: () => undefined },
      { now: () => at },
    );

  function checkIn(standing: SchoolStanding, tenantId: string) {
    const create = jest.fn().mockResolvedValue({ id: 'c' });
    const service = new TertiaryFeaturePhoneService(
      {
        feature_phone_checkins: {
          findFirst: jest.fn().mockResolvedValue(null),
          create,
        },
      } as never,
      [
        {
          provider: 'sandbox',
          authenticate: () => Promise.resolve(true),
          verify: () =>
            Promise.resolve({
              authenticated: true,
              tenantId,
              organizationId: scope.schoolId,
              providerAccountRef: 'ref',
              accountBound: true,
              costAuthorityCurrent: true,
              identityBindingRef: 'binding',
              simSwapDetected: false,
              disclosureCurrent: true,
            }),
        },
      ],
      standing,
    );
    const body = Buffer.from(
      JSON.stringify({
        channel: 'SMS',
        replay_key: 'replay-key-1',
        msisdn_token: 'token-1',
        code: 'AB12',
      }),
    );
    return { create, run: service.receive('sandbox', {}, body) };
  }

  it('blocks every tenant job of a school with no paid subscription', async () => {
    const prisma = {
      tenants: { findFirst: () => Promise.resolve({ id: scope.tenantId }) },
      tenant_subscription: { findUnique: () => Promise.resolve(null) },
    };
    for (const queue of Object.values(QUEUE_NAMES)) {
      const facts = await gatherGateFacts(prisma as never, {
        id: 'job',
        queue,
        tenant_id: scope.tenantId,
        organization_id: null,
        actor_user_id: null,
      });
      expect([queue, decideGate(facts).open]).toEqual([queue, false]);
    }
  });

  it('refuses an attendance check-in and writes nothing', async () => {
    const { run, create } = checkIn(standingAt(ended), scope.tenantId);
    await expect(run).rejects.toMatchObject({
      response: { code: 'SUBSCRIPTION.INACTIVE' },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the check-in during the trial and for another tenant', async () => {
    for (const [at, tenant] of [
      [account().startsAt, scope.tenantId],
      [ended, '11111111-1111-4111-8111-1111111111bb'],
    ] as const) {
      const { run, create } = checkIn(standingAt(at), tenant);
      await run;
      expect(create).toHaveBeenCalledTimes(1);
    }
  });

  function video(standing: SchoolStanding) {
    const transaction = jest.fn().mockResolvedValue('accepted');
    const secret = 'video-callback-test-secret-32-chars';
    const service = new LmsVideoWebhookService(
      { $transaction: transaction } as never,
      {} as never,
      {
        resolve: () =>
          Promise.resolve({
            accountRef: 'fixture_account',
            tenantId: scope.tenantId,
            organizationId: scope.schoolId,
            enabled: true,
            secrets: { current: secret, previous: null },
          }),
      } as never,
      {} as never,
      standing,
    );
    const rawBody = Buffer.from(
      JSON.stringify({
        event_id: 'event-1',
        event_type: 'participant.joined',
        provider_session_ref: 'session-1',
        lesson_ref: scope.schoolId,
        participant_ref: 'participant-1',
        occurred_at: '2026-12-22T12:00:00Z',
      }),
    );
    const timestampSeconds = Math.floor(Date.now() / 1000);
    const signature = sandboxCallbackMac(secret, rawBody, timestampSeconds);
    return {
      transaction,
      run: service.receive({
        accountRef: 'fixture_account',
        rawBody,
        signature,
        timestampSeconds,
      }),
    };
  }

  it('refuses a video participation callback and writes nothing', async () => {
    const { run, transaction } = video(standingAt(ended));
    await expect(run).rejects.toMatchObject({
      response: { code: 'SUBSCRIPTION.INACTIVE' },
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('keeps the video callback during the trial', async () => {
    const { run, transaction } = video(standingAt(account().startsAt));
    await run;
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});
