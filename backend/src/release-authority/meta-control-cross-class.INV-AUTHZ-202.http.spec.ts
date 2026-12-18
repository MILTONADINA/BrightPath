/**
 * INV-AUTHZ-202: a meta-control credential is refused by every ordinary tenant
 * operation's real guard chain, and where the chain admits a release-control
 * session the handler changes only that principal's own rows.
 *
 * The complete AppModule runs with every global and route guard as wired in
 * production. Each ordinary tenant operation (catalogue auth_class
 * `supabase-session`, release-control transport excluded) is driven once with
 * ONLY the cron bearer and once with ONLY a release-control session: tenant-less
 * BFF session of a platform operator + release owner, MFA stepped up. DTO
 * validation is neutralised so a handler the guards admit runs with any body,
 * and the Prisma double returns another tenant's row exactly when a real
 * database would for the predicate given (foreignRowMatches), so a missing
 * tenant or caller predicate turns into a recorded foreign write.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  concretePath,
  isolateMetaControlEnvironment,
  mountedRoutes,
  startMetaControlHarness,
  type MetaControlHarness,
  type MountedRoute,
  type RecordedWrite,
} from './testing/meta-control-http.spec-helper';

isolateMetaControlEnvironment();
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');

const CONTROL_TRANSPORT = new Set([
  'ReleaseAuthorityControlController',
  'ReleaseAuthorityCohortController',
]);
const catalogueClass = new Map(
  (
    JSON.parse(
      readFileSync(
        join(__dirname, '..', '..', 'operation-catalogue.json'),
        'utf8',
      ),
    ) as { operations: { id: string; auth_class: string }[] }
  ).operations.map((row) => [row.id, row.auth_class]),
);
const key = (route: MountedRoute) => `${route.method} ${route.path}`;
/** Ordinary tenant operations, read from the catalogue, never from guards. */
const ordinary = mountedRoutes(AppModule).filter(
  (route) =>
    catalogueClass.get(`backend:${key(route)}`) === 'supabase-session' &&
    !CONTROL_TRANSPORT.has(route.controller),
);
const credentialGated = ordinary.filter((route) => !route.isPublic);

/**
 * Guard-phase writes (before any admission decision completes) that the guard
 * chain performs for every caller, whatever credential it presents.
 */
const GUARD_PHASE_WRITES: Readonly<Record<string, string>> = {
  'raw:rate_limit':
    'throttler storage sweeps expired buckets on first use; no tenant row',
  'raw:idempotency_keys':
    'idempotency store sweeps expired keys on first use; no tenant row',
  'control_plane_audit_facts.create':
    'control-plane refusal audit of the provisioning route (platform table)',
};

/**
 * Ordinary operations whose handler, reached by a release-control session,
 * writes. Each write must name the caller's own id (asserted below); this list
 * pins the set so a new self-service writer is reviewed, and a stale entry
 * fails.
 */
const RELEASE_CONTROL_SELF_WRITES: Readonly<Record<string, string>> = {
  'GET /api/v1/notifications/preferences':
    'own notification_preferences default row (user_id = caller)',
  'PATCH /api/v1/notifications/preferences':
    'own notification_preferences (user_id = caller)',
  'POST /api/v1/notifications/preferences':
    'own notification_preferences (user_id = caller)',
  'PATCH /api/v1/users/me/consents':
    'own profile consents (raw UPDATE bound to the caller id)',
  'POST /api/v1/users/me/onboarding-complete':
    'own profile onboarding flag (id = caller)',
  'POST /api/v1/users/accessibility':
    'own accessibility preferences (user_id = caller)',
  'POST /api/v1/users/notification-preferences':
    'own notification_preferences (user_id = caller)',
  'POST /api/v1/users/:userId/notification-preferences':
    'own notification_preferences; :userId is cosmetic, target is the caller',
  'POST /api/v1/security/sessions/me/terminate-others':
    'own user_sessions and own session revocation events',
  'POST /api/v1/security/sessions/me/terminate-all':
    'own user_sessions, own revoke-all marker and own revocation events',
  'PATCH /api/v1/organization/onboarding-state':
    'own onboarding_state row (user_id = caller, tenant null)',
};

interface Outcome {
  readonly route: MountedRoute;
  readonly status: number;
  readonly admitted: boolean;
  readonly writes: readonly RecordedWrite[];
}

async function drive(
  harness: MetaControlHarness,
  route: MountedRoute,
  headers: Record<string, string>,
): Promise<Outcome> {
  harness.admitted.length = 0;
  harness.writes.length = 0;
  const client = request(harness.app.getHttpServer());
  const method = route.method.toLowerCase() as 'get';
  const response = await client[method](concretePath(route.path))
    .set(headers)
    .send({});
  return {
    route,
    status: response.status,
    admitted: harness.admitted.length > 0,
    writes: [...harness.writes],
  };
}

const guardPhaseOutsideAllowlist = (outcomes: readonly Outcome[]) =>
  outcomes.flatMap((outcome) =>
    outcome.writes
      .filter((write) => write.phase === 'guard')
      .filter((write) => !(write.target in GUARD_PHASE_WRITES))
      .map((write) => `${key(outcome.route)} ${write.target}`),
  );

describe('INV-AUTHZ-202 meta-control credentials cannot drive ordinary tenant operations', () => {
  let harness: MetaControlHarness;
  let cron: Outcome[];
  let control: Outcome[];

  beforeAll(async () => {
    harness = await startMetaControlHarness(AppModule);
    jest
      .spyOn(BrightPathValidationPipe.prototype, 'transform')
      .mockImplementation((value: unknown) => Promise.resolve(value));
    cron = [];
    control = [];
    for (const route of ordinary) {
      cron.push(
        await drive(harness, route, {
          Authorization: `Bearer ${process.env.CRON_SECRET}`,
        }),
      );
      control.push(await drive(harness, route, harness.releaseControlHeaders));
    }
  }, 600_000);

  afterAll(async () => {
    await harness?.app.close();
    jest.restoreAllMocks();
  });

  it('drives every catalogued ordinary tenant operation', () => {
    expect(credentialGated.length).toBeGreaterThan(2500);
    const cronRefused = cron.filter((o) => !o.route.isPublic && !o.admitted);
    const controlRefused = control.filter(
      (o) => !o.route.isPublic && !o.admitted,
    );
    process.stdout.write(
      `meta_control_cross_class ordinary=${ordinary.length} credential_gated=${credentialGated.length} cron_guard_refusals=${cronRefused.length} release_control_guard_refusals=${controlRefused.length} release_control_admitted=${credentialGated.length - controlRefused.length}\n`,
    );
  });

  it('the cron bearer is refused by the guard chain of every credential-gated operation', () => {
    expect(
      cron
        .filter((o) => !o.route.isPublic && o.admitted)
        .map((o) => key(o.route)),
    ).toEqual([]);
    // Public operations admit every caller by design; the bearer adds nothing.
    expect(
      cron
        .filter((o) => !o.route.isPublic)
        .flatMap((o) => o.writes.filter((w) => w.phase === 'handler')),
    ).toEqual([]);
    expect(
      cron
        .filter((o) => !o.route.isPublic)
        .filter((o) => o.status < 400)
        .map((o) => key(o.route)),
    ).toEqual([]);
  });

  it('guard-phase writes are only the reviewed caller-independent infrastructure writes', () => {
    expect(guardPhaseOutsideAllowlist([...cron, ...control])).toEqual([]);
  });

  it('a release-control session changes no row but its own on any ordinary operation', () => {
    const foreign = control
      .filter((o) => !o.route.isPublic)
      .flatMap((o) =>
        o.writes
          .filter((w) => w.phase === 'handler')
          .filter((w) => !w.detail.includes(harness.callerId))
          .map((w) => `${key(o.route)} ${w.target} ${w.detail.slice(0, 160)}`),
      );
    expect(foreign).toEqual([]);
  });

  it('the set of ordinary operations a release-control session writes through is reviewed (stale fails)', () => {
    const writers = control
      .filter((o) => !o.route.isPublic)
      .filter((o) => o.writes.some((w) => w.phase === 'handler'))
      .map((o) => key(o.route))
      .sort();
    expect(writers).toEqual(Object.keys(RELEASE_CONTROL_SELF_WRITES).sort());
  });
});
