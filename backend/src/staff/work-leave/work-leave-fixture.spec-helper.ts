import type { Request } from 'express';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import type { WorkLeaveActor } from './work-leave-access.helper';
import {
  UNCONFIGURED_WORK_LEAVE_PORTS,
  type WorkLeavePorts,
} from './work-leave-ports';

/**
 * Test-only fakes for BPA-WORK-AND-LEAVE row specs (excluded from the build and
 * from coverage by the *.spec-helper.ts convention).
 */

export const TENANT = '00000000-0000-4000-8000-000000000001';
export const ORG = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_ORG = '00000000-0000-4000-8000-0000000000a2';
export const ACTOR = '00000000-0000-4000-8000-0000000000e1';
export const SUBJECT_USER = '00000000-0000-4000-8000-0000000000e2';
export const STAFF_ID = '00000000-0000-4000-8000-0000000000f1';

/** A request of `sub` as the guard leaves it: its snapshot names the acting school. */
export function actingRequest(
  user: Record<string, unknown> = { tenant_id: TENANT, sub: ACTOR },
): Request {
  const req = { user };
  attachSnapshot(req, { kind: 'request', leafSchoolId: ORG } as never);
  return req as unknown as Request;
}

export const actor: WorkLeaveActor = { tenantId: TENANT, actorUserId: ACTOR };

const MODELS = [
  'staff',
  'employment_relationships',
  'employment_term_versions',
  'employment_term_notices',
  'work_schedule_versions',
  'scheduled_shifts',
  'capture_capabilities',
  'time_observations',
  'timesheets',
  'timesheet_versions',
  'timesheet_entries',
  'leave_policy_versions',
  'leave_requests',
  'leave_decisions',
  'leave_evidence',
  'leave_balance_ledger',
  'manual_emergency_leave_records',
  'performance_criteria_versions',
  'performance_assessments',
  'performance_assessment_versions',
  'performance_assessment_responses',
  'performance_assessment_appeals',
  'payroll_time_inputs',
] as const;

type ModelMock = Record<
  | 'findFirst'
  | 'findMany'
  | 'create'
  | 'createMany'
  | 'updateMany'
  | 'aggregate'
  | 'groupBy'
  | 'count',
  jest.Mock
>;

export type FakePrisma = Record<(typeof MODELS)[number], ModelMock> & {
  tenants: { findUnique: jest.Mock };
  $transaction: jest.Mock;
  $executeRaw: jest.Mock;
};

export function fakePrisma(): FakePrisma {
  const prisma = {} as FakePrisma;
  for (const m of MODELS) {
    prisma[m] = {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            id: `${m}-new`,
            created_at: new Date('2026-03-02T08:00:00Z'),
            ...data,
          }),
        ),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      aggregate: jest.fn().mockResolvedValue({ _sum: { days: null } }),
      groupBy: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };
  }
  prisma.tenants = {
    findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
  };
  prisma.$transaction = jest
    .fn()
    .mockImplementation((fn: (tx: FakePrisma) => unknown) =>
      Promise.resolve(fn(prisma)),
    );
  prisma.$executeRaw = jest.fn().mockResolvedValue(1);
  // The subject staff row in the caller's leaf school.
  prisma.staff.findFirst.mockResolvedValue({
    id: STAFF_ID,
    organization_id: ORG,
    user_id: SUBJECT_USER,
  });
  return prisma;
}

export function fakeDeps(
  opts: {
    granted?: boolean;
    ports?: Partial<WorkLeavePorts>;
    prisma?: FakePrisma;
  } = {},
) {
  const prisma = opts.prisma ?? fakePrisma();
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const grants = {
    scopeFor: jest
      .fn()
      .mockResolvedValue(
        opts.granted === false
          ? null
          : { tenantWide: false, organizationIds: [ORG] },
      ),
  };
  const deps = {
    prisma,
    audit,
    grants,
    ports: { ...UNCONFIGURED_WORK_LEAVE_PORTS, ...(opts.ports ?? {}) },
  } as unknown as WorkLeaveFullDeps;
  return { deps, prisma, audit, grants };
}

/** Resource types written to the audit fake, in order. */
export function auditedTypes(audit: { logAwait: jest.Mock }): string[] {
  return audit.logAwait.mock.calls.map(
    (c: unknown[]) => (c[0] as { resourceType: string }).resourceType,
  );
}

/** Every model name written by create/createMany/updateMany. */
export function writtenModels(prisma: FakePrisma): string[] {
  return MODELS.filter(
    (m) =>
      prisma[m].create.mock.calls.length +
        prisma[m].createMany.mock.calls.length +
        prisma[m].updateMany.mock.calls.length >
      0,
  );
}

export function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}
