/**
 * INV-TENANCY-099, feature 62 SR-011 and feature 03 FR-020: the record screens'
 * choices. The real controller, service and approver reader; the acting school
 * and the drafting grant are a revocable test source.
 */
import type { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RecordChoicesController } from '../../departments/school-records/record-choices.controller';
import { RecordChoicesService } from '../../departments/school-records/record-choices.service';
import { W } from '../../departments/school-records/school-record-world.spec-helper';
import {
  outcome,
  requireGuard,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';
import {
  recordWorld,
  requestOf,
  type Caller,
} from './G3.3.record-world.spec-helper';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';

interface Attempt {
  readonly caller: Caller;
  readonly school?: string;
  readonly ended?: boolean;
}

const OWN = '00000000-0000-4000-8000-000000000c01';
const SIBLING = '00000000-0000-4000-8000-000000000c02';
const DRAFTER: Caller = { userId: W.drafterUser };
const APPROVER: Caller = { userId: W.approverUser };
const FOREIGN: Caller = { userId: W.otherUser, tenantId: W.otherTenant };

/** The session's acting school and the one person holding the grant there. */
function actingAt(attempt: Attempt) {
  const own = (tenantId: string, userId: string) =>
    tenantId !== (attempt.caller.tenantId ?? W.tenant) ||
    userId !== attempt.caller.userId ||
    attempt.caller.impersonated
      ? null
      : (attempt.school ?? W.schoolA);
  return {
    actingSchoolId: (tenantId: string, userId: string) =>
      Promise.resolve(own(tenantId, userId)),
    heldAt: (tenantId: string, userId: string) =>
      Promise.resolve(
        !attempt.ended &&
          userId === W.drafterUser &&
          own(tenantId, userId) === W.schoolA
          ? W.schoolA
          : null,
      ),
  } as unknown as ActingSchoolCapabilities;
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
  const grant = w.name('staff_department', W.approverUser);
  if (revoked) w.revoke(grant);
  const controller = new RecordChoicesController(
    new RecordChoicesService(
      w.prisma,
      actingAt(attempt),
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
    siblingSchool: await ask({ caller: DRAFTER, school: W.schoolB }, false),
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
