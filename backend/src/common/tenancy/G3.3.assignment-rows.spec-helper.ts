/** INV-TENANCY-099: the assignment rows, decided by the school-named approver. */
import { BoardingAssignmentOptionsController } from '../../boarding/boarding-assignment-options.controller';
import { assignmentHttpContext } from '../../boarding/assignment-http.helper';
import { HrAssignmentOptionsController } from '../../staff/hr-assignment-options.controller';
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { AssignmentHistoryService } from '../../boarding/assignment-history.service';
import { AssignmentNamedApprover } from '../../boarding/assignment-named-approver.adapter';
import { BoardingPlacementAssignmentsController } from '../../boarding/boarding-placement-assignments.controller';
import { BoardingPlacementAssignmentsService } from '../../boarding/boarding-placement-assignments.service';
import { BoardingWelfareAssignmentsController } from '../../boarding/boarding-welfare-assignments.controller';
import { BoardingWelfareAssignmentsService } from '../../boarding/boarding-welfare-assignments.service';
import { HrStaffAssignmentsController } from '../../staff/hr-staff-assignments.controller';
import { HrStaffAssignmentsService } from '../../staff/hr-staff-assignments.service';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

type Row = Record<string, unknown>;

/** Equality filters are applied; the targets below are seeded to satisfy the rest. */
function targets(rows: Row[] = []) {
  const read = (where: Row = {}) =>
    rows.filter((row) =>
      Object.entries(where).every(
        ([name, want]) =>
          want === null || typeof want !== 'string' || row[name] === want,
      ),
    );
  return {
    rows,
    findFirst: ({ where }: { where?: Row }) =>
      Promise.resolve(read(where)[0] ?? null),
    findMany: ({ where }: { where?: Row }) => Promise.resolve(read(where)),
    create: ({ data }: { data: Row }) => {
      const row = { id: randomUUID(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    },
  };
}

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
  own?: boolean;
  withoutStepUp?: boolean;
  /** The proof is live until the row lock is held, then gone. */
  expiresOnLock?: boolean;
}

const AREAS = [
  {
    controller: BoardingWelfareAssignmentsController,
    service: BoardingWelfareAssignmentsService,
    family: 'boarding.welfare_assignments',
    options: 'boarding.welfare.assignments',
    capability: 'WELFARE_READ',
  },
  {
    controller: BoardingPlacementAssignmentsController,
    service: BoardingPlacementAssignmentsService,
    family: 'boarding.placement_assignments',
    options: 'boarding.placement.assignments',
    capability: 'BOARDING_PLACE',
  },
  {
    controller: HrStaffAssignmentsController,
    service: HrStaffAssignmentsService,
    family: 'employment.assignments',
    options: 'employment.assignments',
    capability: '',
  },
] as const;

export const proveAssignmentApprover: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  const handler = route.handler.name;
  // A picker is served beside the decisions, by its area's handler name.
  const picker =
    route.controller === BoardingAssignmentOptionsController
      ? AREAS[handler === 'welfare' ? 0 : 1]
      : route.controller === HrAssignmentOptionsController
        ? AREAS[2]
        : undefined;
  const area = picker ?? AREAS.find((a) => a.controller === route.controller);
  if (!area) throw new Error(`${route.binding}: not an assignment controller`);
  const served = picker
    ? ['welfare', 'placement', 'options']
    : ['decide', 'list'];
  if (!served.includes(handler))
    throw new Error(`${route.binding}: the proven handler no longer serves it`);
  return proveArea(area, handler === 'decide', picker ? handler : undefined);
};

async function proveArea(
  area: (typeof AREAS)[number],
  writes: boolean,
  picker?: string,
) {
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    const school = attempt.school ?? SCHOOL;
    const subject = attempt.own ? PERSON : OTHER;
    // The target is valid at the attempted school and the caller is a member
    // there, so at another school only the nomination's own school refuses.
    if (school !== SCHOOL)
      w.db.user_roles.rows.push({
        id: randomUUID(),
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: school,
      });
    const nomination = w.nominated({
      operations: [approverOperation(area.family)],
    });
    if (attempt.revoked)
      w.db.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: nomination.id,
      });
    const here = { tenant_id: TENANT, organization_id: school };
    const [dormitory, employment, staff, department] = [1, 2, 3, 4].map(() =>
      randomUUID(),
    );
    const assignments = {
      boarding_welfare_assignments: targets(),
      boarding_welfare_assignment_endings: targets(),
      boarding_placement_assignments: targets(),
      boarding_placement_assignment_endings: targets(),
      hr_staff_assignments: targets(),
      hr_staff_assignment_endings: targets(),
    };
    Object.assign(w.db, assignments, {
      dormitories: targets([{ id: dormitory, ...here }]),
      staff: targets([{ id: staff, user_id: subject, ...here }]),
      hr_employments: targets([
        {
          id: employment,
          staff_id: staff,
          status: 'active',
          effective_from: new Date('2026-01-01'),
          effective_to: null,
          ...here,
        },
      ]),
      hr_exit_transitions: targets(),
      staff_departments: targets([
        {
          id: randomUUID(),
          tenant_id: TENANT,
          staff_id: staff,
          department_id: department,
        },
      ]),
    });
    const clock = w.db.$queryRaw.getMockImplementation();
    let rowLocked = false;
    // The row lock on the resource answers only for this tenant and school.
    w.db.$queryRaw.mockImplementation((query) => {
      // The session's second factor, unless the attempt is without it.
      if (
        query &&
        'text' in query &&
        query.text.includes('auth_mfa_elevations')
      )
        return Promise.resolve(
          (attempt.withoutStepUp || (attempt.expiresOnLock && rowLocked)
            ? []
            : [
                {
                  factor_id: 'factor',
                  elevated_at: new Date(),
                  principal_epoch: 0,
                },
              ]) as never,
        );
      if (!query || !('text' in query) || !query.text.includes('FOR UPDATE'))
        return clock!(query);
      rowLocked = true;
      const [id, tenant, organization] = query.values;
      const locked = tenant === TENANT && organization === school;
      return Promise.resolve((locked ? [{ id }] : []) as never);
    });
    const req = {
      user: {
        sub: PERSON,
        sessionId: 'assignment-session',
        tenant_id: attempt.tenant ?? TENANT,
        ...(attempt.impersonated ? { actorSub: ADMIN } : {}),
      },
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL, SIBLING],
      },
    } as never;
    const prisma = asPrisma(w.db);
    const approvers = new AssignmentNamedApprover(
      new NamedApproverService(prisma, req),
      prisma,
      req,
    );
    const history = new AssignmentHistoryService(prisma, approvers);
    const controller = new area.controller(
      new area.service(prisma, approvers) as never,
      history,
    );
    const answer = await outcome(() =>
      writes
        ? controller.decide(
            school,
            {
              intent_id: randomUUID(),
              action: 'ISSUE',
              reason: 'School recorded assignment',
              evidence_ref: 'paper-1',
              evidence_provenance: 'School recorded nomination',
              effective_from: '2026-01-01',
              ...(area.capability
                ? {
                    dormitory_id: dormitory,
                    staff_user_id: subject,
                    capability: area.capability,
                  }
                : {
                    employment_id: employment,
                    kind: 'department',
                    target_id: department,
                  }),
            } as never,
            req,
          )
        : picker
          ? history.options(assignmentHttpContext(req, school), area.options, {
              kind: area.capability ? 'dormitory' : 'employment',
              limit: 25,
            })
          : controller.list(school, { limit: 25 }, req),
    );
    const effects = Object.values(assignments).reduce(
      (sum, t) => sum + t.rows.length,
      0,
    );
    return `${answer} effects=${effects}`;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(writes ? { ownAssignment: { own: true } } : {}),
    ...(writes ? { withoutStepUp: { withoutStepUp: true } } : {}),
    ...(writes ? { expiredInTheWait: { expiresOnLock: true } } : {}),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: `ADMIT effects=${writes ? 1 : 0}`,
      siblingSchool: '403 effects=0',
      // Not disclosed: a read finds no school there; a decision refuses a
      // caller who is not its named approver before any target is read.
      foreignTenant: `${writes ? 403 : 404} effects=0`,
      impersonated: '403 effects=0',
      afterRevocation: '403 effects=0',
      ...(writes ? { ownAssignment: '403 effects=0' } : {}),
      ...(writes
        ? { withoutStepUp: '403 SECURITY.STEP_UP.REQUIRED effects=0' }
        : {}),
      ...(writes
        ? { expiredInTheWait: '403 SECURITY.STEP_UP.REQUIRED effects=0' }
        : {}),
    },
  };
}
