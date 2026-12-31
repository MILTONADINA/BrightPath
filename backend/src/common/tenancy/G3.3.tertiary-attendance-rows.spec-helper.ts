/**
 * INV-TENANCY-099: the feature 85 course attendance routes (b1231), decided by
 * the real TertiaryAttendanceAdmissionGuard over stored grants only. Six of
 * them admit nobody today: no method approval, biometric off, no capability.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { matches } from '../../auth/role-grants/role-grants.spec-helper';
import { SCHOOL_GRANT_DOOR_KEY } from '../../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { TertiaryAttendanceAdmissionGuard } from '../../tertiary-attendance/tertiary-attendance-admission.guard';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TertiaryAttendanceAdmissionService,
  type TertiaryAttendanceFlagSource,
} from '../../tertiary-attendance/tertiary-attendance-admission.service';
import {
  outcome,
  reflector,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const SCHOOL = id(2);
const FOREIGN = id(4);
const PERSON = id(5);

type Row = Record<string, unknown>;

interface Attempt {
  tenant?: string;
  impersonated?: boolean;
  granted?: boolean;
  revoked?: boolean;
}

/** One person: staff at SCHOOL, holding the one named capability there. */
function world(capability: string | undefined, attempt: Attempt) {
  const grant = (fields: Row): Row => ({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    scope_kind: 'SCHOOL',
    principal_id: PERSON,
    status: 'ACTIVE',
    effective_from: new Date(0),
    effective_to: null,
    ...fields,
  });
  const grants = [grant({ id: 'membership', role: 'teacher' })];
  if (capability && attempt.granted !== false && !attempt.revoked)
    grants.push(
      grant({
        id: 'named',
        role: null,
        delegable: false,
        operations: [capability],
        mfa_condition: 'REQUIRED',
      }),
    );
  return {
    access_grants: {
      findMany: ({ where }: { where: Row }) => {
        // `operations: { has }` is not modelled by the shared matcher.
        const rest = { ...where };
        delete rest.operations;
        return Promise.resolve(grants.filter((row) => matches(row, rest)));
      },
    },
    organizations: {
      findFirst: ({ where }: { where: { AND: [Row] } }) =>
        Promise.resolve(
          where.AND[0].tenant_id === TENANT && where.AND[0].id === SCHOOL
            ? { id: SCHOOL }
            : null,
        ),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    profiles: {
      findFirst: () => Promise.resolve({ status: null, archived_at: null }),
    },
    students: { findMany: () => Promise.resolve([]) },
  };
}

const ADMITS_NOBODY = [
  'qr-challenges',
  'qr-responses',
  'nfc/batches',
  'nfc/cards',
  'biometrics',
];

export const proveTertiaryAttendance: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, TertiaryAttendanceAdmissionGuard);
  const capability = reflector.get<string>(
    SCHOOL_GRANT_DOOR_KEY,
    route.handler,
  );
  const admits = !ADMITS_NOBODY.some((part) => route.binding.includes(part));
  // The activation flag is on here: this row proves who is admitted once it
  // is. A release-restricted runtime keeps it off (AC1, its own test).
  const off = new DenyAllTertiaryAttendanceFlagSource();
  const source: TertiaryAttendanceFlagSource = {
    flags: () => ({ ...off.flags(), courseAttendance: true }),
    methodApprovals: () => off.methodApprovals(),
  };
  const decide = (attempt: Attempt = {}) => {
    const req = {
      user: {
        sub: PERSON,
        tenant_id: attempt.tenant ?? TENANT,
        ...(attempt.impersonated
          ? { actorSub: id(99), impersonationSessionId: id(98) }
          : {}),
      },
      headers: {},
      organizationScope: undefined as { organizationIds: string[] } | undefined,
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
    const guard = new TertiaryAttendanceAdmissionGuard(
      reflector,
      new TertiaryAttendanceAdmissionService(source),
      world(capability, attempt) as never,
    );
    const context = new ExecutionContextHost(
      [req],
      route.controller as never,
      route.handler,
    );
    return outcome(
      () => guard.canActivate(context),
      () => `ADMIT ${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    noGrant: { granted: false },
    afterRevocation: { revoked: true },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
  };
  const actual: Record<string, string> = {};
  const expected: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases)) {
    actual[name] = (await decide(attempt)).split(' TERTIARY')[0];
    expected[name] = name === 'positive' && admits ? `ADMIT ${SCHOOL}` : '403';
  }
  for (const name of Object.keys(actual))
    if (actual[name].startsWith('403 ')) actual[name] = '403';
  return { actual, expected };
};
