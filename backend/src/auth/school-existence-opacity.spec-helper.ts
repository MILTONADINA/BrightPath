import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import type { ExecutionContext } from '@nestjs/common';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { matches, type Row } from '../common/testing/in-memory-where';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const FOREIGN_TENANT = '20000000-0000-4000-8000-000000000001';
export const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
export const SIBLING_SCHOOL = 'a0000000-0000-4000-8000-000000000002';
export const FOREIGN_SCHOOL = 'a0000000-0000-4000-8000-000000000003';
export const MISSING = 'a0000000-0000-4000-8000-000000000099';
export const LOCAL = 'd0000000-0000-4000-8000-000000000001';
export const SIBLING = 'd0000000-0000-4000-8000-000000000002';
export const FOREIGN = 'd0000000-0000-4000-8000-000000000003';
export const ACTOR = 'c0000000-0000-4000-8000-000000000001';
export const SCHOOL_PROFILE = 'e0000000-0000-4000-8000-000000000001';
export const SIBLING_PROFILE = 'e0000000-0000-4000-8000-000000000002';
export const FOREIGN_PROFILE = 'e0000000-0000-4000-8000-000000000003';

export function table(rows: Row[]) {
  const select = ({ where }: { where: Row }) =>
    rows.filter((row) => matches(row, where));
  return {
    findFirst: jest.fn((args: { where: Row }) =>
      Promise.resolve(select(args)[0] ?? null),
    ),
    findMany: jest.fn((args: { where: Row }) => Promise.resolve(select(args))),
    count: jest.fn((args: { where: Row }) =>
      Promise.resolve(select(args).length),
    ),
    create: jest.fn(),
  };
}

export function opacityWorld(role = 'admin') {
  const organizations = table([
    { id: SCHOOL, tenant_id: TENANT, type: 'school', is_active: true },
    { id: SIBLING_SCHOOL, tenant_id: TENANT, type: 'school', is_active: true },
    {
      id: FOREIGN_SCHOOL,
      tenant_id: FOREIGN_TENANT,
      type: 'school',
      is_active: true,
    },
  ]);
  const objects = [
    { id: LOCAL, tenant_id: TENANT, organization_id: SCHOOL },
    { id: SIBLING, tenant_id: TENANT, organization_id: SIBLING_SCHOOL },
    { id: FOREIGN, tenant_id: FOREIGN_TENANT, organization_id: FOREIGN_SCHOOL },
  ];
  const world = {
    ...requestSnapshotReads({
      tenantId: TENANT,
      organizationId: SCHOOL,
      roles: [{ role, tenant_id: TENANT, organization_id: SCHOOL }],
    }),
    organizations,
    schools: table([
      { id: SCHOOL_PROFILE, tenant_id: TENANT, organization_id: SCHOOL },
      {
        id: SIBLING_PROFILE,
        tenant_id: TENANT,
        organization_id: SIBLING_SCHOOL,
      },
      {
        id: FOREIGN_PROFILE,
        tenant_id: FOREIGN_TENANT,
        organization_id: FOREIGN_SCHOOL,
      },
    ]),
    students: table(objects.map((row) => ({ ...row, deleted_at: null }))),
    calendar_events: table(
      objects.map((row) => ({
        ...row,
        title: 'School event',
        event_type: 'meeting',
        start_date: new Date('2026-12-01'),
        end_date: new Date('2026-12-01'),
      })),
    ),
    grades: table([]),
    classes: table([]),
    assessments: table([]),
    assessment_policy_versions: table([]),
    assessment_definition_versions: table([]),
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-a' }) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'taught-learner' }),
    },
  };
  // The teacher is employed at SCHOOL (Feature 31 FR-001).
  return staffedAt(world, SCHOOL);
}

// Authentication is synthetic; route authorization, controllers, services and
// WHERE evaluation are real. No provider, database or release claim is made.
export const authenticate = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      sub: ACTOR,
      tenant_id: TENANT,
    };
    return true;
  },
};

export function refusal(response: { status: number; text: string }) {
  // Only request metadata (timestamp and submitted path) is excluded. Compare
  // every semantic error-contract field; callers pin the correlation header.
  const { meta: _meta, ...body } = JSON.parse(response.text) as Record<
    string,
    unknown
  >;
  return { status: response.status, body };
}
