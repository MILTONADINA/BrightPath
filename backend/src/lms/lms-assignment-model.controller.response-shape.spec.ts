import { randomUUID } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsAssignmentModelController } from './lms-assignment-model.controller';
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';
import { currentCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import { buildFakePrisma } from './lms-model-fake-prisma.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/** INV-CONTRACT-023: assignment publication publishes what its service returns. */
const TENANT = '00000000-0000-4000-8000-0000000000e1';
const SCHOOL = '00000000-0000-4000-8000-0000000000e2';
const TEACHER = '00000000-0000-4000-8000-0000000000e3';
const ASSIGNMENT = '00000000-0000-4000-8000-0000000000e4';
const PARTITION = 'a0000000-0000-4000-8000-0000000acc01';
const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

async function world() {
  const { prisma, tables } = buildFakePrisma();
  staffedAt(prisma, SCHOOL);
  tables.tenants.rows.push({ id: TENANT, timezone: 'Africa/Nairobi' });
  tables.lms_accommodation_partitions.rows.push({
    id: PARTITION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
  });
  tables.profiles.rows.push({ id: TEACHER, tenant_id: TENANT });
  tables.user_roles.rows.push({
    user_id: TEACHER,
    tenant_id: TENANT,
    role: 'admin',
    organization_id: null,
  });
  // Policy versions get a database uuid in production; the fake's serial id is not one.
  const policies = tables.lms_assignment_policy_versions;
  const create = policies.create.getMockImplementation();
  policies.create.mockImplementation((args, journal) =>
    create!({ data: { id: randomUUID(), ...args.data } }, journal),
  );
  const draft: Record<string, unknown> = {
    id: ASSIGNMENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    anchor_kind: 'class_subject',
    class_id: '00000000-0000-4000-8000-0000000000e5',
    subject_id: '00000000-0000-4000-8000-0000000000e6',
    course_offering_id: null,
    course_id: null,
    lifecycle_state: 'draft',
    policy_version: null,
    assignment_version: 1,
    created_by: TEACHER,
    submission_format: null,
    title: 'HW',
    description: 'd',
    instructions: null,
    max_score: null,
    due_date: null,
    allow_late_submission: false,
    late_penalty_percent: null,
    is_published: false,
    created_at: new Date('2026-11-01T00:00:00Z'),
    updated_at: new Date('2026-11-01T00:00:00Z'),
  };
  draft.creator_assignment_version = await currentCreatorAssignmentVersion(
    prisma as never,
    TENANT,
    draft as never,
  );
  tables.lms_assignments.rows.push(draft);
  return new LmsAssignmentPublishService(prisma as never, {
    filePurposesEnabled: false,
  });
}

describe('INV-CONTRACT-023 LMS assignment model responses match their published DTOs', () => {
  it('publish: the bound policy version on the first publish and on its replay', async () => {
    const service = await world();
    const body = {
      intent_id: '00000000-0000-4000-9000-000000000001',
      base_version: 1,
      max_score: '100',
      score_unit: 'points',
      score_precision: 2,
      due_local: '2026-11-20T14:00',
      submission_format: 'text_entry',
      text_max_chars: 5000,
      attempts_allowed: 2,
      accommodation_rule_ref: PARTITION,
      extension_rule_ref: 'ext-v1',
      lateness_rule_ref: 'none',
      correction_rule_ref: 'corr-v1',
      appeal_rule_ref: 'appeal-v1',
    } as never;
    const published = await service.publish(
      TEACHER,
      ASSIGNMENT,
      body,
      ADMIN_ROWS,
    );
    const replay = await service.publish(TEACHER, ASSIGNMENT, body, ADMIN_ROWS);
    expect(published.policy).toMatchObject({ version: 1, kind: 'publish' });
    expect(replay).toEqual(published);
    expect([
      ...routeResponseMismatches(
        LmsAssignmentModelController,
        'publish',
        published,
      ),
      ...routeResponseMismatches(
        LmsAssignmentModelController,
        'publish',
        replay,
      ),
    ]).toEqual([]);
  });
});
