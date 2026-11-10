import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LmsAssignmentJourneyExtensionDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyPublishDto,
  LmsAssignmentJourneyRecordResultDto,
  LmsAssignmentJourneySubmitAttemptDto,
} from '../dto/lms-assignment-journey.dto';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { journeyIdempotencyKey, journeyPageSize } from '../lms-assignment-journey.helper';
import {
  ASSIGNMENT, INTENT, STUDENT, TEACHER, TENANT,
  asPrisma, journeyPrismaMock, withAssignment, withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

jest.mock('../../common/capabilities/lms-assignment-journey.capabilities', () => {
  const actual = jest.requireActual('../../common/capabilities/lms-assignment-journey.capabilities');
  return { ...actual, journeyCapabilitiesForRoles: () => new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)) };
});

async function errors(cls: new () => object, plain: object) {
  return (await validate(plainToInstance(cls, plain))).map((e) => e.property);
}

describe('FR-014 validated DTOs, bounded lists and durable idempotency', () => {
  it('every effectful DTO requires intent_id', async () => {
    for (const cls of [
      LmsAssignmentJourneyPublishDto,
      LmsAssignmentJourneySubmitAttemptDto,
      LmsAssignmentJourneyExtensionDto,
      LmsAssignmentJourneyRecordResultDto,
    ]) {
      expect(await errors(cls, {})).toContain('intent_id');
    }
  });

  it('lists are capped at 100 per page', async () => {
    expect(await errors(LmsAssignmentJourneyPageQueryDto, { limit: 101 })).toContain('limit');
    expect(journeyPageSize(1000)).toBe(100);
    expect(journeyPageSize(undefined)).toBe(25);
  });

  it('scores are exact decimal strings', async () => {
    const base = { intent_id: INTENT, action: 'SAVE', baseResultVersion: 0 };
    expect(await errors(LmsAssignmentJourneyRecordResultDto, { ...base, score: '12.345' })).toContain('score');
    expect(await errors(LmsAssignmentJourneyRecordResultDto, { ...base, score: '12.34' })).toEqual([]);
  });

  it('uses the Idempotency-Key header or an intent-derived key', () => {
    expect(journeyIdempotencyKey('client-key-123', INTENT)).toBe('client-key-123');
    expect(journeyIdempotencyKey(undefined, INTENT)).toBe(`intent:${INTENT}`);
  });

  it('an extension grant replays the same intent without a second write', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withStaffAssignment(prisma);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    const row = { id: 'e1', version_no: 1, due_at: new Date('2026-11-09T00:00:00Z') };
    prisma.assignment_extensions.create.mockResolvedValue(row);
    const service = new LmsAssignmentExtensionService(asPrisma(prisma));
    const dto = { intent_id: INTENT, studentRef: STUDENT, dueInstant: '2026-11-09T00:00:00Z', reasonCode: 'MEDICAL' };
    const first = await service.grant(TENANT, TEACHER, ASSIGNMENT, dto);
    expect(first).toMatchObject({ replayed: false, body: { version: 1 } });
    const digest = prisma.assignment_extensions.create.mock.calls[0][0].data.effect_digest;
    prisma.assignment_extensions.findFirst.mockResolvedValue({ ...row, effect_digest: digest });
    const second = await service.grant(TENANT, TEACHER, ASSIGNMENT, dto);
    expect(second.replayed).toBe(true);
    expect(prisma.assignment_extensions.create).toHaveBeenCalledTimes(1);
  });
});
