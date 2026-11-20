import { ConflictException } from '@nestjs/common';
import {
  ClinicalEmergencyActionService,
  emergencyActionDigest,
} from './clinical-emergency-action.service';
import {
  UnconfiguredEmergencyDispatch,
  type EmergencyDispatchPort,
  type EmergencyWindowPort,
} from './clinical-emergency.ports';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008) behaviour spec for the emergency-action
 * dispatch outcome. With no dispatch adapter the action records an indeterminate
 * outcome, and a replay of the same intent never dispatches again.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-nurse-1';
const LEARNER = 'stu-a';
const INTENT = '99999999-9999-4999-8999-999999999999';
const WINDOW = '88888888-8888-4888-8888-888888888888';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (overrides: Partial<RecordEmergencyActionDto> = {}) =>
  Object.assign(new RecordEmergencyActionDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    reason: 'Fall in playground; manual first aid given',
    disclosure_scope: 'minimum',
    ...overrides,
  });

const openWindow: EmergencyWindowPort = {
  currentWindow: jest.fn().mockResolvedValue({ windowId: WINDOW }),
};

describe('FR-011 emergency action dispatch outcome', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_emergency_actions: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_emergency_actions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'action-fr011',
          ...data,
          review_state: 'review_required',
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
  });

  const service = (dispatch: EmergencyDispatchPort) =>
    new ClinicalEmergencyActionService(
      prisma as PrismaService,
      openWindow,
      dispatch,
    );

  it('FR-011 with no dispatch adapter the action is recorded indeterminate and nothing is sent', async () => {
    const result = await new ClinicalEmergencyActionService(
      prisma as PrismaService,
      openWindow,
    ).record(TENANT, ACTOR, SCOPE, dto());
    expect(prisma.clinical_emergency_actions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ dispatch_state: 'pending' }),
    });
    expect(prisma.clinical_emergency_actions.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'action-fr011',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        dispatch_state: 'pending',
      },
      data: { dispatch_state: 'indeterminate' },
    });
    expect(result).toMatchObject({
      dispatch_state: 'indeterminate',
      replayed: false,
    });
    await expect(new UnconfiguredEmergencyDispatch().dispatch()).resolves.toBe(
      'indeterminate',
    );
  });

  it('FR-011 a configured adapter that confirms records sent', async () => {
    const dispatch: EmergencyDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    const result = await service(dispatch).record(TENANT, ACTOR, SCOPE, dto());
    expect(dispatch.dispatch).toHaveBeenCalledTimes(1);
    expect(prisma.clinical_emergency_actions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { dispatch_state: 'sent' } }),
    );
    expect(result.dispatch_state).toBe('sent');
  });

  it('FR-011 an adapter that throws is recorded indeterminate, never sent', async () => {
    const dispatch: EmergencyDispatchPort = {
      dispatch: jest.fn().mockRejectedValue(new Error('timeout')),
    };
    const result = await service(dispatch).record(TENANT, ACTOR, SCOPE, dto());
    expect(prisma.clinical_emergency_actions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { dispatch_state: 'indeterminate' } }),
    );
    expect(result.dispatch_state).toBe('indeterminate');
  });

  it('FR-011 a replay of the same intent returns the stored state and never dispatches again', async () => {
    const digest = emergencyActionDigest(
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: ACTOR,
        intentId: INTENT,
      },
      LEARNER,
      dto(),
    );
    prisma.clinical_emergency_actions.findFirst.mockResolvedValue({
      id: 'action-fr011',
      review_state: 'review_required',
      effect_digest: digest,
      dispatch_state: 'indeterminate',
    });
    const dispatch: EmergencyDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    const result = await service(dispatch).record(TENANT, ACTOR, SCOPE, dto());
    expect(dispatch.dispatch).not.toHaveBeenCalled();
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      dispatch_state: 'indeterminate',
      replayed: true,
    });
  });

  it('FR-011 a reused intent with different content is a conflict and dispatches nothing', async () => {
    prisma.clinical_emergency_actions.findFirst.mockResolvedValue({
      id: 'action-fr011',
      review_state: 'review_required',
      effect_digest: 'f'.repeat(64),
      dispatch_state: 'sent',
    });
    const dispatch: EmergencyDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    await expect(
      service(dispatch).record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(dispatch.dispatch).not.toHaveBeenCalled();
  });

  it('FR-011 a lost recording race is refused rather than reported as sent', async () => {
    prisma.clinical_emergency_actions.updateMany.mockResolvedValue({
      count: 0,
    });
    const dispatch: EmergencyDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    await expect(
      service(dispatch).record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
