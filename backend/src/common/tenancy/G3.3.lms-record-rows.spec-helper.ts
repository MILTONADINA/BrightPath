/**
 * INV-TENANCY-099, feature 67 FR-014.c and feature 69 FR-004.a: the two-person
 * LMS records. The real LmsRecordGuard, authority and acting-school reader over
 * a store that applies the filters they send.
 */
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  LmsRecordAuthority,
  LmsRecordGuard,
} from '../../lms/evidence/lms-record-authority.service';
import {
  PUBLISHER,
  TENANT,
  namedGrant,
  world,
} from '../../lms/evidence/lms-records.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  reflector,
  requireGuard,
  SESSION_ID,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';

const FAMILIES: Record<string, { draft: string; publish: string }> = {
  'discussion-policies': {
    draft: 'lms.discussion.policy.draft',
    publish: 'lms.discussion.policy.publish',
  },
  'completion-records': {
    draft: 'lms.completion.evidence.draft',
    publish: 'lms.completion.evidence.record',
  },
  'media-representations': {
    draft: 'lms.media.representation.draft',
    publish: 'lms.media.representation.record',
  },
};

interface Attempt {
  readonly tenant?: string;
  readonly impersonated?: boolean;
  readonly grantSchool?: string;
  readonly revoked?: boolean;
}

async function ask(route: CompiledRoute, attempt: Attempt): Promise<string> {
  const family = FAMILIES[route.binding.split('/')[4]];
  const publishing = route.binding.endsWith('/publish');
  // A UUID subject: the session-liveness read refuses any other. The grant,
  // not the person, is what separates the two halves here.
  const person = PUBLISHER;
  const grant = namedGrant(publishing ? family.publish : family.draft, {
    principal_id: person,
    ...(attempt.grantSchool ? { organization_id: attempt.grantSchool } : {}),
  });
  const store = world([grant]);
  Object.assign(store, {
    $queryRaw: () =>
      Promise.resolve([
        {
          not_after: null,
          factor_id: 'factor',
          elevated_at: new Date(),
          principal_epoch: 1,
          has_verified_factor: true,
        },
      ]),
  });
  if (attempt.revoked) store.access_grants.rows.pop();
  const request = {
    user: {
      sub: person,
      tenant_id: attempt.tenant ?? TENANT,
      sessionId: SESSION_ID,
      ...(attempt.impersonated ? { actorSub: 'support' } : {}),
    },
  };
  const prisma = store as unknown as PrismaService;
  const guard = new LmsRecordGuard(
    new LmsRecordAuthority(
      new ActingSchoolCapabilities(prisma, request),
      prisma,
    ),
    reflector,
  );
  return outcome(
    () => guard.canActivate(routeContext(route, request)),
    () => 'ADMIT',
  );
}

export const proveLmsRecord: Prover = async (route): Promise<RowResult> => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, LmsRecordGuard);
  const actual = {
    positive: await ask(route, {}),
    siblingSchool: await ask(route, { grantSchool: 'school-y' }),
    foreignTenant: await ask(route, { tenant: 'tenant-2' }),
    impersonated: await ask(route, { impersonated: true }),
    afterRevocation: await ask(route, { revoked: true }),
  };
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      siblingSchool: '403',
      foreignTenant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
