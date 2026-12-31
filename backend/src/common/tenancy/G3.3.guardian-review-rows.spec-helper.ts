/** INV-TENANCY-099: guardian holds (feature 21 P3-34), decided in the service. */
import { randomUUID } from 'node:crypto';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  GuardianAccessPausedController,
  GuardianReviewController,
} from '../../identity/guardian-review.controller';
import { GuardianReviewService } from '../../identity/guardian-review.service';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
}

interface Statement {
  sql?: string;
  values?: unknown[];
}

/** The clock answers; every other statement is recorded and finds nothing. */
function recording(w: ReturnType<typeof world>) {
  const seen: Statement[] = [];
  w.db.$queryRaw.mockImplementation((query?: Statement) => {
    if (query?.sql?.includes('epoch_ms'))
      return Promise.resolve([
        { epoch_ms: w.clock.now.getTime(), isolation: w.clock.isolation },
      ]);
    if (query?.sql) seen.push(query);
    return Promise.resolve([]);
  });
  return seen;
}

/** `target=true` means the handler went past authority to read its subject. */
export const proveGuardianReview: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApproverPathSchoolGuard);
  requireHandler(route, GuardianReviewController, 'list', 'decide');
  const writes = route.handler.name === 'decide';
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    w.nominated({
      principal_id: ADMIN,
      granted_by: OTHER,
      operations: ['school.named_approver.guardian_review'],
    });
    if (attempt.revoked) w.db.access_grants.rows.length = 1;
    const seen = recording(w);
    const user = {
      sub: ADMIN,
      tenant_id: attempt.tenant ?? TENANT,
      sessionId: randomUUID(),
      ...(attempt.impersonated ? { actorSub: OTHER } : {}),
    };
    const controller = await fromModule(GuardianReviewController, w.db, [
      GuardianReviewService,
      {
        provide: NamedApproverService,
        useFactory: () =>
          new NamedApproverService(w.prisma, { user } as never),
      },
    ]);
    const school = attempt.school ?? SCHOOL;
    const answer = await outcome(() =>
      writes
        ? controller.decide({ user } as never, school, {
            action: 'lift',
            case_id: randomUUID(),
            expected_version: 1,
            intent_id: randomUUID(),
          })
        : controller.list({ user } as never, school, { view: 'links' }),
    );
    const read = seen.some((s) => s.sql?.includes('public.students'));
    return `${answer} target=${read}`;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    withoutGrant: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  const refused = '403 target=false';
  return {
    actual,
    expected: {
      // A decision on a case that does not exist is stale, after authority.
      positive: writes ? '409 target=true' : 'ADMIT target=true',
      siblingSchool: refused,
      foreignTenant: refused,
      impersonated: refused,
      withoutGrant: refused,
    },
  };
};

/** Self read: the statement binds the session tenant and the caller only. */
export const provePausedAccess: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, GuardianAccessPausedController, 'paused');
  const w = world();
  const seen = recording(w);
  const controller = await fromModule(GuardianAccessPausedController, w.db, [
    GuardianReviewService,
    { provide: NamedApproverService, useValue: {} },
  ]);
  const actual = {
    positive: await outcome(() =>
      controller.paused(
        { user: { sub: ADMIN, tenant_id: TENANT } } as never,
        {},
      ),
    ),
    binds: [...new Set((seen[0]?.values ?? []).slice(0, 3))].join(' '),
  };
  return {
    actual,
    expected: { positive: 'ADMIT', binds: `${TENANT} ${ADMIN}` },
  };
};
