/**
 * INV-TENANCY-099: the supervisor qualification and conflict records (feature 77
 * FR-033, FR-034). The only door is the school grant of a capability the closed
 * catalogue does not list, so the shipped catalogue admits NOBODY. The scoping
 * behind the door is shown with the capability listed for this row only.
 */
import * as catalogue from '../../auth/role-grants/school-capability.catalogue';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  SUPERVISOR_CONFLICT_RECORD,
  SUPERVISOR_QUALIFICATION_MANAGE,
} from '../../university/research-staff-records.capabilities';
import { UniversityResearchConflictsController } from '../../university/university-research-conflicts.controller';
import { UniversityResearchConflictsService } from '../../university/university-research-conflicts.service';
import { UniversityResearchQualificationsController } from '../../university/university-research-qualifications.controller';
import { UniversityResearchQualificationsService } from '../../university/university-research-qualifications.service';
import { ErrorCode } from '../errors/error-codes';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

type Row = Record<string, unknown>;
const STAFF_A1 = 'e0000000-0000-4000-8000-0000000000a1';
const STAFF_A2 = 'e0000000-0000-4000-8000-0000000000a2';
const OWN_STAFF = 'e0000000-0000-4000-8000-0000000000a3';
const LEARNER_A1 = 'f0000000-0000-4000-8000-0000000000a1';
const LEARNER_A2 = 'f0000000-0000-4000-8000-0000000000a2';
const HELD_ROW = '99999999-0000-4000-8000-000000000001';
const SIBLING_ROW = '99999999-0000-4000-8000-000000000002';
const START = new Date('2026-01-01T00:00:00Z');

interface Attempt {
  grantTenant?: string;
  staffId?: string;
  personId?: string;
  impersonated?: boolean;
  revoked?: boolean;
  /** Ask with the catalogue as shipped. */
  shipped?: boolean;
}

export const proveResearchStaffRecord: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  const qualification =
    route.controller === UniversityResearchQualificationsController;
  if (qualification)
    requireHandler(
      route,
      UniversityResearchQualificationsController,
      'record',
      'end',
      'list',
    );
  else
    requireHandler(
      route,
      UniversityResearchConflictsController,
      'record',
      'list',
    );
  const capability = qualification
    ? SUPERVISOR_QUALIFICATION_MANAGE
    : SUPERVISOR_CONFLICT_RECORD;
  const method = route.handler.name;

  const decide = async (attempt: Attempt = {}): Promise<string> => {
    const w = grantWorld();
    const grantTenant = attempt.grantTenant ?? TENANT_A;
    // Staff membership, then the named grant of the capability.
    w.grant(grantTenant, LEAF_A1, 'teacher');
    w.prisma.access_grants.rows.push({
      id: 'named-grant',
      tenant_id: grantTenant,
      scope_kind: 'SCHOOL',
      organization_id: LEAF_A1,
      principal_id: PRINCIPAL_A1,
      role: null,
      operations: [capability],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: START,
      effective_to: null,
    });
    if (attempt.revoked) w.revoke(TENANT_A, 'named-grant');
    const staff = (id: string, organization_id: string, user_id: string) => ({
      id,
      tenant_id: TENANT_A,
      organization_id,
      user_id,
    });
    // One stored row at each school, so a dropped school predicate shows.
    const held = (organization_id: string, staff_id: string): Row => ({
      id: organization_id === LEAF_A1 ? HELD_ROW : SIBLING_ROW,
      tenant_id: TENANT_A,
      organization_id,
      staff_id,
      person_id: LEARNER_A1,
      code: 'MSC',
      valid_from: START,
      valid_to: null,
    });
    const qualifications: Row[] = [
      held(LEAF_A1, STAFF_A1),
      held(LEAF_A2, STAFF_A2),
    ];
    const conflicts: Row[] = [];
    if (method === 'list' && !qualification)
      conflicts.push(held(LEAF_A1, STAFF_A1));
    const update = (rows: Row[]) => ({
      ...table(rows, []),
      update: ({ where, data }: { where: Row; data: Row }) => {
        const row = rows.find((r) => r.id === where.id) as Row;
        return Promise.resolve(Object.assign(row, data));
      },
    });
    const prisma: Record<string, unknown> = liveSnapshotPrisma(TENANT_A, {
      ...w.prisma,
      user_roles: table([], []),
      profiles: {
        ...table(
          [{ id: PRINCIPAL_A1, tenant_id: TENANT_A, status: 'active' }],
          [],
        ),
        findUnique: () =>
          Promise.resolve({ tenant_id: TENANT_A, status: 'active' }),
      },
      staff: table(
        [
          staff(STAFF_A1, LEAF_A1, 'someone'),
          staff(STAFF_A2, LEAF_A2, 'someone-else'),
          staff(OWN_STAFF, LEAF_A1, PRINCIPAL_A1),
        ],
        [],
      ),
      students: table(
        [
          { id: LEARNER_A1, tenant_id: TENANT_A, organization_id: LEAF_A1 },
          { id: LEARNER_A2, tenant_id: TENANT_A, organization_id: LEAF_A2 },
        ],
        [],
      ),
      staff_research_qualifications: update(qualifications),
      supervisor_conflict_declarations: table(conflicts, []),
      audit_logs: table([], []),
      audit_facts: table([], []),
      $executeRaw: () => Promise.resolve(0),
    });
    prisma.$transaction = (run: (tx: object) => unknown) => run(prisma);

    const listing = attempt.shipped
      ? undefined
      : jest.replaceProperty(catalogue, 'SCHOOL_CAPABILITIES', {
          ...catalogue.SCHOOL_CAPABILITIES,
          [capability]: { spec: '77:FR-033', mfa: 'NONE' },
        });
    try {
      const guard = await fromModule(RolesGuard, prisma);
      const controller = qualification
        ? await fromModule(UniversityResearchQualificationsController, prisma, [
            UniversityResearchQualificationsService,
          ])
        : await fromModule(UniversityResearchConflictsController, prisma, [
            UniversityResearchConflictsService,
          ]);
      const extra: Extra = attempt.impersonated ? IMPERSONATED : {};
      const staffId = attempt.staffId ?? STAFF_A1;
      const req = sessionRequest(route, { ...extra, params: { staffId } });
      const args: Record<string, unknown[]> = {
        record: qualification
          ? [staffId, { code: 'PHD', valid_from: START.toISOString() }, req]
          : [staffId, { person_id: attempt.personId ?? LEARNER_A1 }, req],
        end: [staffId, staffId === STAFF_A2 ? SIBLING_ROW : HELD_ROW, req],
        list: [staffId, req],
      };
      let seen = '';
      const result = await outcome(
        async () => {
          await guard.canActivate(routeContext(route, req));
          const value = (await Reflect.apply(
            route.handler,
            controller,
            args[method],
          )) as { data?: Row[]; organization_id?: string };
          const rows = value.data ?? [value];
          seen = rows.map((r) => String(r.organization_id)).join(',');
        },
        () => `ADMIT:${seen}`,
      );
      return result;
    } finally {
      listing?.restore();
    }
  };

  const cases: Record<string, Attempt> = {
    shippedCatalogue: { shipped: true },
    positive: {},
    // Everything it names is at the sibling, so only the school bound refuses.
    siblingSchool: { staffId: STAFF_A2, personId: LEARNER_A2 },
    foreignTenant: { grantTenant: TENANT_B },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(method === 'record' && qualification
      ? { ownRecord: { staffId: OWN_STAFF } }
      : {}),
    ...(method === 'record' && !qualification
      ? { siblingPerson: { personId: LEARNER_A2 } }
      : {}),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);

  // RolesGuard's own refusal: a plain 403 body, not a DomainException.
  const refused = '403';
  return {
    actual,
    expected: {
      shippedCatalogue: refused,
      positive: `ADMIT:${LEAF_A1}`,
      siblingSchool: '404',
      foreignTenant: refused,
      impersonated: refused,
      afterRevocation: refused,
      ...('ownRecord' in cases
        ? { ownRecord: `409 ${ErrorCode.RESEARCH_CONFLICT_OF_INTEREST}` }
        : {}),
      ...('siblingPerson' in cases ? { siblingPerson: '404' } : {}),
    },
  };
};
