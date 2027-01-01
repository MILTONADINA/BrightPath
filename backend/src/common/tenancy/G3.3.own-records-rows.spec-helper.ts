/**
 * INV-TENANCY-099, OWN_RELATIONSHIP rows: the real OwnRecordGuard over a double
 * that applies the where the backend sends. The relationship alone admits.
 */
import { OwnRecordGuard } from '../../own-records/own-record.guard';
import { OwnRecordsController } from '../../own-records/own-records.controller';
import { matches } from '../../identity/identity-relationship-store.spec-helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../../identity/learner-relationship-live-set.helper';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  PRINCIPAL_A2,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  SESSION_ID,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const LEARNER = 'cccc0001-0000-4000-8000-000000000001';
const GUARDIAN = 'cccc0002-0000-4000-8000-000000000002';

export const proveOwnRelationship: Prover = async (route) => {
  requireGuard(route, OwnRecordGuard);
  const guarded = route.binding.includes(':studentId');
  requireHandler(
    route,
    OwnRecordsController,
    ...(guarded
      ? (['childInvoices', 'childPayments'] as const)
      : (['ownInvoices', 'ownPayments', 'children'] as const)),
  );
  const selfRoute = route.binding.includes('/own-records/fees/');
  let revoked = false;
  const student = () => ({
    id: LEARNER,
    tenant_id: TENANT_A,
    organization_id: LEAF_A1,
    profile_id: selfRoute ? PRINCIPAL_A1 : null,
    current_status: revoked && selfRoute ? 'withdrawn' : 'active',
    deleted_at: null,
  });
  const link = () => ({
    tenant_id: TENANT_A,
    organization_id: LEAF_A1,
    learner_id: LEARNER,
    party_type: 'guardian',
    party_id: GUARDIAN,
    purpose: 'guardian',
    state: revoked ? 'disputed' : 'active',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
  });
  const rows = (read: () => object[]) => ({
    findMany: ({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        read().filter((row) =>
          matches(row as Record<string, unknown>, where),
        ),
      ),
    findFirst: () => Promise.resolve(null),
  });
  const guard = await fromModule(
    OwnRecordGuard,
    liveSnapshotPrisma(TENANT_A, {
      user_roles: rows(() => []),
      students: rows(() => [student()]),
      learner_relationships: rows(() => (selfRoute ? [] : [link()])),
      guardians: rows(() => [
        { id: GUARDIAN, tenant_id: TENANT_A, user_id: PRINCIPAL_A1 },
      ]),
      organizations: {
        findMany: () => Promise.resolve([{ id: LEAF_A1 }, { id: LEAF_A2 }]),
        findFirst: () => Promise.resolve(null),
      },
    }),
  );
  const decide = (extra: Extra = {}) => {
    const req = sessionRequest(route, {
      params: guarded ? { studentId: LEARNER } : {},
      ...extra,
    });
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  const saved = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
  process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
  try {
    const actual = {
      positive: await decide(),
      foreignTenant: await decide({
        user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B, sessionId: SESSION_ID },
      }),
      other: await decide({
        user: { sub: PRINCIPAL_A2, tenant_id: TENANT_A, sessionId: SESSION_ID },
      }),
      impersonated: await decide(IMPERSONATED),
    };
    revoked = true;
    return {
      actual: { ...actual, afterRevocation: await decide() },
      expected: {
        positive: 'ADMIT',
        foreignTenant: '403',
        other: '403',
        impersonated: '403',
        afterRevocation: '403',
      },
    };
  } finally {
    process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = saved;
  }
};
