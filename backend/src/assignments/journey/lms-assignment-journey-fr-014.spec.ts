import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LmsAssignmentJourneyLatenessReviewDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyPublishDto,
  LmsAssignmentJourneyRecordResultDto,
} from '../dto/lms-assignment-journey.dto';
import {
  LmsAssignmentModelExtensionDto,
  LmsAssignmentModelSubmitDto,
} from '../../lms/dto/lms-assignment-model.dto';
// DC-1: the attempt and extension write paths are the Feature 65 model's.
import { LmsAssignmentExtensionService } from '../../lms/lms-assignment-extension.service';
import { LmsAssignmentPublishService } from '../../lms/lms-assignment-publish.service';
import { currentCreatorAssignmentVersion } from '../../lms/lms-creator-assignment-version.helper';
import { buildFakePrisma } from '../../lms/lms-model-fake-prisma.spec-helper';
import {
  journeyIdempotencyKey,
  journeyPageSize,
} from '../lms-assignment-journey.helper';
import { INTENT } from './lms-assignment-journey.spec-helper';
import { staffedAt } from '../../teacher/teaching-assignee.spec-helper';

jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

async function errors(cls: new () => object, plain: object) {
  return (await validate(plainToInstance(cls, plain))).map((e) => e.property);
}

describe('FR-014 validated DTOs, bounded lists and durable idempotency', () => {
  it('every effectful DTO requires intent_id', async () => {
    for (const cls of [
      LmsAssignmentJourneyPublishDto,
      LmsAssignmentModelSubmitDto,
      LmsAssignmentModelExtensionDto,
      LmsAssignmentJourneyRecordResultDto,
      LmsAssignmentJourneyLatenessReviewDto,
    ]) {
      expect(await errors(cls, {})).toContain('intent_id');
    }
  });

  it('lists are capped at 100 per page', async () => {
    expect(
      await errors(LmsAssignmentJourneyPageQueryDto, { limit: 101 }),
    ).toContain('limit');
    expect(journeyPageSize(1000)).toBe(100);
    expect(journeyPageSize(undefined)).toBe(25);
  });

  it('scores are exact decimal strings', async () => {
    const base = { intent_id: INTENT, action: 'SAVE', baseResultVersion: 0 };
    expect(
      await errors(LmsAssignmentJourneyRecordResultDto, {
        ...base,
        score: '12.345',
      }),
    ).toContain('score');
    expect(
      await errors(LmsAssignmentJourneyRecordResultDto, {
        ...base,
        score: '12.34',
      }),
    ).toEqual([]);
  });

  it('uses the Idempotency-Key header or an intent-derived key', () => {
    expect(journeyIdempotencyKey('client-key-123', INTENT)).toBe(
      'client-key-123',
    );
    expect(journeyIdempotencyKey(undefined, INTENT)).toBe(`intent:${INTENT}`);
  });

  it('an extension grant replays the same intent without a second write', async () => {
    const { prisma, tables } = buildFakePrisma({});
    staffedAt(prisma, 'school-x');
    tables.profiles.rows.push({ id: 'u-teacher', tenant_id: 'tenant-1' });
    tables.user_roles.rows.push({
      user_id: 'u-teacher',
      tenant_id: 'tenant-1',
      role: 'admin',
      organization_id: null,
    });
    const draft: Record<string, unknown> = {
      id: 'asg-d',
      tenant_id: 'tenant-1',
      organization_id: 'school-x',
      anchor_kind: 'class_subject',
      class_id: 'cl1',
      subject_id: 's1',
      course_offering_id: null,
      course_id: null,
      lifecycle_state: 'draft',
      policy_version: null,
      assignment_version: 1,
      created_by: 'u-teacher',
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
      'tenant-1',
      draft as never,
    );
    tables.lms_assignments.rows.push(draft);
    const profile = { filePurposesEnabled: false };
    const rows = [{ role: 'admin', organization_id: null }];
    await new LmsAssignmentPublishService(prisma as never, profile).publish(
      'u-teacher',
      'asg-d',
      {
        intent_id: '00000000-0000-4000-9000-000000000001',
        base_version: 1,
        max_score: '100',
        score_unit: 'points',
        score_precision: 2,
        due_local: '2026-11-20T14:00',
        submission_format: 'text_entry',
        text_max_chars: 5000,
        attempts_allowed: 2,
        accommodation_rule_ref: 'a0000000-0000-4000-8000-0000000acc01',
        extension_rule_ref: 'ext-v1',
        lateness_rule_ref: 'none',
        correction_rule_ref: 'corr-v1',
        appeal_rule_ref: 'appeal-v1',
      } as never,
      rows,
    );
    const service = new LmsAssignmentExtensionService(prisma as never, profile);
    const dto = {
      intent_id: INTENT,
      base_version: 2,
      kind: 'extension',
      reason: 'power outage on the due day',
      due_local: '2026-11-22T14:00',
    } as never;
    const first = await service.extend('u-teacher', 'asg-d', dto, rows);
    expect(first.policy).toMatchObject({
      version: 2,
      kind: 'extension',
      supersedes_version: 1,
    });
    const second = await service.extend('u-teacher', 'asg-d', dto, rows);
    expect(second.policy.id).toBe(first.policy.id);
    expect(tables.lms_assignment_policy_versions.rows).toHaveLength(2);
  });
});
