/**
 * INV-TENANCY-099: the feature 91 FR-022 and FR-023 routes. Seven are decided
 * by the real TvetAccommodationGrantGuard over stored grants only; the assigned
 * route is decided by the service from the attempt's recorded owner.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { matches, table } from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { TvetAccommodationChoicesService } from '../../tvet/competency/tvet-accommodation-choices.service';
import { TvetAccommodationGrantGuard } from '../../tvet/competency/tvet-accommodation-grant.guard';
import { TvetAccommodationAssignedController } from '../../tvet/tvet-accommodation-assigned.controller';
import { TvetAccommodationChoicesController } from '../../tvet/tvet-accommodation-choices.controller';
import { TvetAccommodationRequestsController } from '../../tvet/tvet-accommodation-requests.controller';
import { TvetCompetencyAccommodationsController } from '../../tvet/tvet-competency-accommodations.controller';
import {
  fromModule,
  outcome,
  reflector,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const SCHOOL = id(2);
const SIBLING = id(3);
const FOREIGN = id(4);
const PERSON = id(5);
const STAFF = id(6);
const ATTEMPT = id(7);

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
}

type Row = Record<string, unknown>;

const grantRow = (fields: Row): Row => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  status: 'ACTIVE',
  effective_from: new Date(0),
  effective_to: null,
  ...fields,
});

/** One person: school staff, holding the approve grant at SCHOOL only. */
function world(revoked: boolean) {
  const grants = [
    grantRow({ id: 'membership', role: 'teacher' }),
    grantRow({
      id: 'named',
      role: null,
      delegable: false,
      operations: ['tvet.accommodation.approve'],
      mfa_condition: 'REQUIRED',
    }),
  ];
  return {
    access_grants: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(
          grants.filter((row) => {
            // `operations: { has }` is not modelled by the shared matcher.
            const rest = { ...where };
            delete rest.operations;
            return matches(row, rest);
          }),
        ),
    },
    organizations: {
      findFirst: ({ where }: { where: { AND: [Row] } }) =>
        Promise.resolve(
          where.AND[0].tenant_id === TENANT &&
            [SCHOOL, SIBLING].includes(where.AND[0].id as string)
            ? { id: where.AND[0].id }
            : null,
        ),
    },
    access_grant_revocations: {
      findMany: () =>
        Promise.resolve(
          revoked
            ? [
                {
                  tenant_id: TENANT,
                  organization_id: SCHOOL,
                  grant_id: 'named',
                },
              ]
            : [],
        ),
    },
    profiles: {
      findFirst: () => Promise.resolve({ status: null, archived_at: null }),
    },
    staff: {
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(
          where.tenant_id === TENANT && where.organization_id === SCHOOL
            ? { id: STAFF }
            : null,
        ),
    },
    competency_attempts: table(
      [
        {
          id: ATTEMPT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: id(8),
          unit_version_id: id(9),
          rule_version_id: id(10),
          opened_by: STAFF,
        },
      ],
      [],
    ),
    competency_accommodations: table([], []),
  };
}

function session(route: Parameters<Prover>[0], attempt: Attempt) {
  const school = attempt.school ?? SCHOOL;
  const req = {
    user: {
      sub: PERSON,
      tenant_id: attempt.tenant ?? TENANT,
      ...(attempt.impersonated
        ? { actorSub: id(99), impersonationSessionId: id(98) }
        : {}),
    },
    headers: {},
    method: route.binding.split(' ')[0],
    query: { organization_id: school },
    body: { organization_id: school },
  };
  attachSnapshot(req, {
    kind: 'request',
    subjectId: PERSON,
    principalTenantId: req.user.tenant_id,
    mfa: {
      requireMfa: false,
      factor: null,
      sessionProven: true,
      hasVerifiedFactor: true,
    },
  } as never);
  return req;
}

export const proveTvetAccommodation: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const assigned = route.controller === TvetAccommodationAssignedController;
  if (assigned) {
    requireHandler(route, TvetAccommodationAssignedController, 'list');
  } else {
    requireGuard(route, TvetAccommodationGrantGuard);
  }
  const controller = [
    TvetAccommodationRequestsController,
    TvetAccommodationChoicesController,
    TvetCompetencyAccommodationsController,
    TvetAccommodationAssignedController,
  ].find((candidate) => candidate === route.controller);
  if (!controller) throw new Error(`no accommodation row for ${route.binding}`);

  const decide = async (attempt: Attempt = {}) => {
    const db = world(attempt.revoked === true);
    const req = session(route, attempt);
    if (assigned) {
      const instance = await fromModule(
        TvetAccommodationAssignedController,
        db,
        [TvetAccommodationChoicesService],
      );
      return outcome(() =>
        Reflect.apply(route.handler, instance, [
          { organization_id: req.query.organization_id, attempt_id: ATTEMPT },
          req,
        ]),
      );
    }
    const guard = new TvetAccommodationGrantGuard(reflector, db as never);
    const context = new ExecutionContextHost([req], controller, route.handler);
    return outcome(() => guard.canActivate(context));
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    ...(assigned ? {} : { afterRevocation: { revoked: true } }),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  // The assessor route has no guard to refuse: another scope is not found.
  const elsewhere = assigned ? '404' : '403';
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      siblingSchool: elsewhere,
      foreignTenant: elsewhere,
      impersonated: '403',
      ...(assigned ? {} : { afterRevocation: '403' }),
    },
  };
};
