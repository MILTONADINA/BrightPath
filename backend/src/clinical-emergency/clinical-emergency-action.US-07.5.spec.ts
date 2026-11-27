import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  ClinicalEmergencyActionService,
  emergencyActionDigest,
} from './clinical-emergency-action.service';
import {
  UnconfiguredEmergencyWindow,
  type EmergencyWindowPort,
} from './clinical-emergency.ports';
import { ClinicalEmergencyController } from './clinical-emergency.controller';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-07.5 (BP-HEALTH-EMERGENCY-ACTION-001): an emergency or break-glass action is
 * recorded with its actor, reason and minimum disclosure, opens for review, and
 * is never produced by an application alert.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const ACTOR = 'user-responder-1';
const LEARNER = 'stu-a';
const INTENT = '66666666-6666-4666-8666-666666666666';
const WINDOW = '88888888-8888-4888-8888-888888888888';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (over: Partial<RecordEmergencyActionDto> = {}) =>
  Object.assign(new RecordEmergencyActionDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    reason: 'Collapsed in playground; first aid given',
    disclosure_scope: 'minimum',
    ...over,
  });

describe('US-07.5 emergency care action', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_emergency_actions: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let windows: { currentWindow: jest.Mock };
  let service: ClinicalEmergencyActionService;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_emergency_actions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'action-1',
          ...data,
          review_state: 'review_required',
        })),
      },
    };
    windows = {
      currentWindow: jest.fn().mockResolvedValue({ windowId: WINDOW }),
    };
    service = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      windows as EmergencyWindowPort,
    );
  });

  it('US-07.5 the action route is release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalEmergencyController,
      ),
    ).toBe('clinical-emergency-action');
  });

  it('US-07.5 with no emergency window configured, nothing is recorded', async () => {
    const denied = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      new UnconfiguredEmergencyWindow(),
    );
    await expect(
      denied.record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });

  it('US-07.5 a learner outside the actor school answers as not found and writes nothing', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: LEARNER,
      organization_id: OTHER_SCHOOL,
    });
    await expect(
      service.record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });

  it('US-07.5 a recorded action keeps actor, window, reason and minimum disclosure and opens for review', async () => {
    const result = await service.record(TENANT, ACTOR, SCOPE, dto());
    const data = prisma.clinical_emergency_actions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      actor_id: ACTOR,
      window_id: WINDOW,
      intent_id: INTENT,
      reason: 'Collapsed in playground; first aid given',
      disclosure_scope: 'minimum',
    });
    // FR-011: with no dispatch adapter the outcome is visible as indeterminate.
    expect(result).toEqual({
      id: 'action-1',
      review_state: 'review_required',
      dispatch_state: 'indeterminate',
      replayed: false,
    });
  });

  it('US-07.5 an application alert verifies nothing: the result claims no safety or authority', async () => {
    const result = await service.record(TENANT, ACTOR, SCOPE, dto());
    expect(result).not.toHaveProperty('verified');
    expect(result).not.toHaveProperty('authorised');
    expect(result).not.toHaveProperty('treatment');
    expect(result.review_state).toBe('review_required');
  });

  it('US-07.5 a replayed intent collapses to the one recorded action', async () => {
    prisma.clinical_emergency_actions.findFirst.mockResolvedValue({
      id: 'action-1',
      actor_id: ACTOR,
      learner_id: LEARNER,
      reason: 'Collapsed in playground; first aid given',
      disclosure_scope: 'minimum',
      review_state: 'review_required',
      effect_digest: emergencyActionDigest(
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: ACTOR,
          intentId: INTENT,
        },
        LEARNER,
        dto(),
      ),
    });
    const result = await service.record(TENANT, ACTOR, SCOPE, dto());
    expect(result.replayed).toBe(true);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });

  it('US-07.5 an intent reused for a different action is a conflict', async () => {
    prisma.clinical_emergency_actions.findFirst.mockResolvedValue({
      id: 'action-1',
      actor_id: ACTOR,
      learner_id: LEARNER,
      reason: 'another reason',
      disclosure_scope: 'minimum',
      review_state: 'review_required',
      effect_digest: emergencyActionDigest(
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: ACTOR,
          intentId: INTENT,
        },
        LEARNER,
        dto({ reason: 'another reason' }),
      ),
    });
    await expect(
      service.record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });
});
