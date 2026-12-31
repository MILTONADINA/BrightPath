/**
 * INV-TENANCY-099, feature 62 SR-011 and feature 03 FR-020: the record screens'
 * choices. The real controller, service, approver reader and acting-school
 * reader over the record world's stored rows.
 */
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RecordChoicesController } from '../../departments/school-records/record-choices.controller';
import { RecordChoicesService } from '../../departments/school-records/record-choices.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { W } from '../../departments/school-records/school-record-world.spec-helper';
import {
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  SESSION_ID,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';
import {
  recordWorld,
  requestOf,
  type Caller,
  type RecordWorld,
} from './G3.3.record-world.spec-helper';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';

interface Attempt {
  readonly caller: Caller;
  /** The school the drafting grant names. */
  readonly grantSchool?: string;
  readonly ended?: boolean;
}

const OWN = '00000000-0000-4000-8000-000000000c01';
const SIBLING = '00000000-0000-4000-8000-000000000c02';
const DRAFTER: Caller = { userId: W.drafterUser };
// Named at one school only: the shared approver works at two, so has no
// single acting school (feature 62 SR-009).
const APPROVER: Caller = { userId: W.memberUser };
const FOREIGN: Caller = { userId: W.otherUser, tenantId: W.otherTenant };

/** The shipped acting-school reader over the world's rows and a live session. */
function actingFor(w: RecordWorld, caller: Caller) {
  const stored: unknown = w.prisma;
  const { profiles, user_roles } = stored as PrismaService;
  const {
    access_grants,
    access_grant_revocations,
    platform_grant_revocations,
  } = stored as PrismaService;
  const prisma: unknown = liveSnapshotPrisma(caller.tenantId ?? W.tenant, {
    profiles,
    user_roles,
    // The world's double has no NOT filter: name the two schools here.
    organizations: {
      findFirst: ({ where }: { where: object }) => {
        const asked = JSON.stringify(where);
        const id = [W.schoolA, W.schoolB].find((s) => asked.includes(s));
        return Promise.resolve(
          id && asked.includes(W.tenant)
            ? { id, type: 'school', is_active: true }
            : null,
        );
      },
    },
    access_grants,
    access_grant_revocations,
    platform_grant_revocations,
  });
  const { user } = requestOf(caller) as { user: object };
  return new ActingSchoolCapabilities(
    prisma as PrismaService,
    {
      user: { ...user, sessionId: SESSION_ID },
    } as never,
  );
}

async function ask(attempt: Attempt, revoked: boolean): Promise<string> {
  const w = await recordWorld();
  // The world's departments carry no activity flag; the read asks for it.
  for (const [id, school] of [
    [OWN, W.schoolA],
    [SIBLING, W.schoolB],
  ])
    w.push('departments', {
      id,
      tenant_id: W.tenant,
      organization_id: school,
      name: 'Choice',
      is_active: true,
    });
  w.push('profiles', {
    id: W.memberUser,
    tenant_id: W.tenant,
    status: 'active',
  });
  w.push('user_roles', {
    id: 'choice-approver-role',
    tenant_id: W.tenant,
    organization_id: W.schoolA,
    user_id: W.memberUser,
  });
  const grant = w.name('staff_department', W.memberUser);
  // Membership of the school: a capability counts only for its staff.
  w.push('access_grants', {
    id: '00000000-0000-4000-8000-000000000c04',
    tenant_id: W.tenant,
    organization_id: W.schoolA,
    scope_kind: 'SCHOOL',
    principal_id: W.drafterUser,
    role: 'teacher',
    delegable: false,
    operations: ['BP-GRADE-DRAFT-001'],
    purposes: [],
    status: 'ACTIVE',
    mfa_condition: 'NONE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
  });
  // The drafter's stored department.manage grant.
  w.push('access_grants', {
    id: '00000000-0000-4000-8000-000000000c03',
    tenant_id: W.tenant,
    organization_id: attempt.grantSchool ?? W.schoolA,
    scope_kind: 'SCHOOL',
    principal_id: W.drafterUser,
    role: null,
    delegable: false,
    operations: ['department.manage'],
    purposes: [],
    status: 'ACTIVE',
    mfa_condition: 'NONE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: attempt.ended ? new Date('2026-01-02T00:00:00Z') : null,
  });
  if (revoked) w.revoke(grant);
  const controller = new RecordChoicesController(
    new RecordChoicesService(
      w.prisma,
      actingFor(w, attempt.caller),
      w.approversFor(attempt.caller),
    ),
  );
  let ids: string[] = [];
  return outcome(
    async () => {
      const page = await controller.list(
        { kind: 'department' },
        requestOf(attempt.caller),
      );
      ids = page.data.map((row) => row.id).sort();
    },
    // Own school only: the sibling school's department is never offered.
    () => `ADMIT own=${ids.includes(OWN)} sibling=${ids.includes(SIBLING)}`,
  );
}

export const proveRecordChoices: Prover = async (
  route: CompiledRoute,
): Promise<RowResult> => {
  requireGuard(route, SupabaseGuard);
  if (
    route.controller !== RecordChoicesController ||
    route.handler.name !== 'list'
  )
    throw new Error(`${route.binding}: the choices read no longer serves it`);
  const actual = {
    positive: await ask({ caller: DRAFTER }, false),
    namedApprover: await ask({ caller: APPROVER }, false),
    siblingSchool: await ask(
      { caller: DRAFTER, grantSchool: W.schoolB },
      false,
    ),
    foreignTenant: await ask({ caller: FOREIGN }, false),
    impersonated: await ask(
      { caller: { ...DRAFTER, impersonated: true } },
      false,
    ),
    endedGrant: await ask({ caller: DRAFTER, ended: true }, false),
    afterRevocation: await ask({ caller: APPROVER }, true),
  };
  const admitted = 'ADMIT own=true sibling=false';
  return {
    actual,
    expected: {
      positive: admitted,
      namedApprover: admitted,
      siblingSchool: '403',
      foreignTenant: '403',
      impersonated: '403',
      endedGrant: '403',
      afterRevocation: '403',
    },
  };
};
