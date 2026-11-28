import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementCaseOpenDto } from './dto/placement-case.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { openPlacementCase } from './tvet-placement-case-open.helper';

/** Shared in-memory harness for the feature-92 FR-015 / FR-017 case specs. */
export const TENANT = 'tenant-a';
export const ORG = 'org-1';
export const ACTOR = 'coordinator-1';
export const OWNER = 'owner-1';
export const PLACEMENT = '11111111-1111-4111-8111-111111111111';
export const CASE = '44444444-4444-4444-8444-444444444444';

export const grantAll: PlacementGrantSource = {
  granted: () =>
    Promise.resolve([
      'placement.case.open',
      'placement.case.route',
      'placement.case.read',
    ] as never),
};

export const open = (
  patch: Partial<PlacementCaseOpenDto> = {},
): PlacementCaseOpenDto => ({
  intent_id: 'intent-case-01',
  kind: 'employer_outage',
  base_version: 3,
  owner_id: OWNER,
  reason: 'Employer unreachable this reporting week',
  ...patch,
});

export function harness(status = 'ongoing') {
  const cases: Record<string, unknown>[] = [];
  const routes: Record<string, unknown>[] = [];
  const placement = {
    id: PLACEMENT,
    status,
    placement_version: 3,
    students: { organization_id: ORG },
  };
  const tx = {
    industry_attachments: {
      updateMany: jest.fn(() => {
        placement.status = 'suspended';
        placement.placement_version += 1;
        return Promise.resolve({ count: 1 });
      }),
    },
    placement_cases: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: CASE,
          case_version: 1,
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        cases.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        Object.assign(cases[0], {
          state: data.state,
          case_version: (cases[0].case_version as number) + 1,
        });
        return Promise.resolve({ count: 1 });
      }),
    },
    placement_case_routes: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `route-${routes.length}`,
          created_at: new Date(),
          ...data,
        };
        routes.push(row);
        return Promise.resolve(row);
      }),
    },
  };
  const prisma = {
    industry_attachments: {
      findFirst: jest.fn(() => Promise.resolve(placement)),
    },
    user_roles: { findFirst: jest.fn(() => Promise.resolve({ id: 'role-1' })) },
    attachment_logbooks: { count: jest.fn(() => Promise.resolve(7)) },
    placement_supervisor_assignments: {
      findFirst: jest.fn(() => Promise.resolve({ id: 'assign-2' })),
    },
    placement_log_disputes: {
      findFirst: jest.fn(() => Promise.resolve({ id: 'dispute-1' })),
    },
    placement_outcomes: {
      findFirst: jest.fn(() => Promise.resolve({ outcome_kind: 'incomplete' })),
    },
    placement_cases: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          cases.find(
            (c) =>
              (where.intent_id === undefined ||
                c.intent_id === where.intent_id) &&
              (where.id === undefined || c.id === where.id) &&
              (where.kind === undefined ||
                (c.kind === where.kind && c.state !== 'closed')),
          ) ?? null,
        ),
      ),
    },
    placement_case_routes: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          routes.find((r) => r.intent_id === where.intent_id) ?? null,
        ),
      ),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) =>
      Promise.resolve(fn(tx)),
    ),
  } as unknown as PrismaService;
  const audit = {
    logAwait: jest.fn(() => Promise.resolve(undefined)),
  } as unknown as AuditService;
  return { prisma, audit, tx, cases, routes, placement };
}

export const run = (
  h: ReturnType<typeof harness>,
  input: PlacementCaseOpenDto,
  grants = grantAll,
) =>
  openPlacementCase(h.prisma, h.audit, grants, {
    placementId: PLACEMENT,
    tenantId: TENANT,
    actorId: ACTOR,
    input,
  });
