import { ForbiddenException } from '@nestjs/common';
import { getMetadataStorage } from 'class-validator';
import { ClinicalEmergencyActionService } from './clinical-emergency-action.service';
import {
  UnconfiguredEmergencyWindow,
  type EmergencyWindowPort,
} from './clinical-emergency.ports';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-005 (BP-HEALTH-EMERGENCY-ACTION-001) behaviour spec. Recording an emergency
 * action is human-authorised, names the actor, reason and minimum disclosure,
 * never treats an application alert as verification or as authority for care,
 * and never blocks manual care. The route is release-gated (US-07.5).
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-nurse-1';
const LEARNER = 'stu-a';
const INTENT = '77777777-7777-4777-8777-777777777777';
const WINDOW = '88888888-8888-4888-8888-888888888888';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = () =>
  Object.assign(new RecordEmergencyActionDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    reason: 'Fall in playground; manual first aid given',
    disclosure_scope: 'minimum',
  });

describe('FR-005 emergency action recording', () => {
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
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'action-fr005',
          ...data,
          review_state: 'review_required',
        })),
      },
    };
  });

  it('FR-005 the request DTO has no alert, verification, diagnosis or treatment field', () => {
    const fields = [
      ...new Set(
        getMetadataStorage()
          .getTargetValidationMetadatas(
            RecordEmergencyActionDto,
            '',
            true,
            false,
          )
          .map((m) => m.propertyName),
      ),
    ].sort();
    expect(fields).toEqual(
      ['disclosure_scope', 'intent_id', 'learner_id', 'reason'].sort(),
    );
  });

  it('FR-005 an action with no current window is refused and nothing is written', async () => {
    const service = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      new UnconfiguredEmergencyWindow(),
    );
    await expect(
      service.record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });

  it('FR-005 a recorded action names actor, reason and minimum disclosure and is never a verified result', async () => {
    const windows: EmergencyWindowPort = {
      currentWindow: jest.fn().mockResolvedValue({ windowId: WINDOW }),
    };
    const service = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      windows,
    );
    const result = await service.record(TENANT, ACTOR, SCOPE, dto());
    const data = prisma.clinical_emergency_actions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      actor_id: ACTOR,
      window_id: WINDOW,
      reason: 'Fall in playground; manual first aid given',
      disclosure_scope: 'minimum',
    });
    expect(result).not.toHaveProperty('verified');
    expect(result).not.toHaveProperty('diagnosis');
    expect(result.review_state).toBe('review_required');
  });

  it('FR-005 a failing window authority writes no action row', async () => {
    const windows: EmergencyWindowPort = {
      currentWindow: jest.fn().mockRejectedValue(new Error('authority down')),
    };
    const service = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      windows,
    );
    await expect(service.record(TENANT, ACTOR, SCOPE, dto())).rejects.toThrow(
      'authority down',
    );
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-001 refuses an emergency action without a current break-glass window', async () => {
    const service = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      new UnconfiguredEmergencyWindow(),
    );
    await expect(
      service.record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
  });

  it('BP-HEALTH-EMERGENCY-ACTION-001 FR-005: records actor, window, reason and minimum disclosure as an unverified action; no window refuses and an outage writes nothing', async () => {
    // DTO carries no alert/verification/diagnosis/treatment field
    const fields = getMetadataStorage()
      .getTargetValidationMetadatas(RecordEmergencyActionDto, '', true, false)
      .map((m) => m.propertyName);
    expect(fields).not.toEqual(
      expect.arrayContaining(['alert', 'verified', 'diagnosis', 'treatment']),
    );
    expect([...new Set(fields)].sort()).toEqual(
      ['disclosure_scope', 'intent_id', 'learner_id', 'reason'].sort(),
    );

    // no current actor window -> refused, nothing written
    const none = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      new UnconfiguredEmergencyWindow(),
    );
    await expect(
      none.record(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();

    // window authority outage -> no row, error surfaces (manual care is outside the app)
    const down = new ClinicalEmergencyActionService(prisma as PrismaService, {
      currentWindow: jest.fn().mockRejectedValue(new Error('authority down')),
    });
    await expect(down.record(TENANT, ACTOR, SCOPE, dto())).rejects.toThrow(
      'authority down',
    );
    expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();

    // current window -> actor, reason and minimum disclosure recorded, never verified
    const service = new ClinicalEmergencyActionService(
      prisma as PrismaService,
      { currentWindow: jest.fn().mockResolvedValue({ windowId: WINDOW }) },
    );
    const result = await service.record(TENANT, ACTOR, SCOPE, dto());
    expect(prisma.clinical_emergency_actions.create).toHaveBeenCalledTimes(1);
    const data = prisma.clinical_emergency_actions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      actor_id: ACTOR,
      window_id: WINDOW,
      reason: 'Fall in playground; manual first aid given',
      disclosure_scope: 'minimum',
    });
    expect(result).not.toHaveProperty('verified');
    expect(result).not.toHaveProperty('diagnosis');
    expect(result).not.toHaveProperty('treatment');
    expect(result.review_state).toBe('review_required');
  });
});
