import { ConflictException } from '@nestjs/common';
import {
  ClinicalEmergencyActionService,
  emergencyActionDigest,
} from '../clinical-emergency/clinical-emergency-action.service';
import type { EmergencyWindowPort } from '../clinical-emergency/clinical-emergency.ports';
import { RecordEmergencyActionDto } from '../clinical-emergency/dto/record-emergency-action.dto';
import { ClinicalScreeningService } from '../clinical-screening/clinical-screening.service';
import type {
  ScreeningConsentPort,
  ScreeningProtocolPort,
} from '../clinical-screening/clinical-screening.ports';
import {
  CorrectScreeningObservationDto,
  RecordScreeningObservationDto,
} from '../clinical-screening/dto/screening-observation.dto';
import { screeningDigest } from '../clinical-screening/clinical-screening.review.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014) for the emergency-action and
 * screening write paths: each replayed intent matches only the same operation,
 * actor, school and content by the stored effect digest, and a mismatch conflicts
 * without writing.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const LEARNER = 'stu-a';
const ACTOR = 'user-responder-1';
const OTHER_ACTOR = 'user-responder-2';
const WINDOW = '88888888-8888-4888-8888-888888888888';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const EMERGENCY_INTENT = '66666666-6666-4666-8666-666666666666';
const SCREEN_INTENT = '99999999-9999-4999-8999-999999999999';
const SCREEN_INTENT_2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const GROUP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PROTOCOL = 'vision-snellen';
const HEX64 = /^[0-9a-f]{64}$/;

const emergencyDto = (over: Partial<RecordEmergencyActionDto> = {}) =>
  Object.assign(new RecordEmergencyActionDto(), {
    learner_id: LEARNER,
    intent_id: EMERGENCY_INTENT,
    reason: 'Collapsed in playground; first aid given',
    disclosure_scope: 'minimum',
    ...over,
  });

const recordDto = (over: Partial<RecordScreeningObservationDto> = {}) =>
  Object.assign(new RecordScreeningObservationDto(), {
    learner_id: LEARNER,
    intent_id: SCREEN_INTENT,
    protocol_id: PROTOCOL,
    protocol_version: 2,
    measured_value: 6,
    measured_unit: 'lines',
    ...over,
  });

const correctDto = (over: Partial<CorrectScreeningObservationDto> = {}) =>
  Object.assign(new CorrectScreeningObservationDto(), {
    intent_id: SCREEN_INTENT_2,
    base_version_no: 1,
    protocol_id: PROTOCOL,
    protocol_version: 2,
    measured_value: 7,
    measured_unit: 'lines',
    ...over,
  });

describe('FR-011 clinical effect write paths (emergency, screening)', () => {
  describe('emergency action', () => {
    let prisma: {
      students: { findFirst: jest.Mock };
      clinical_emergency_actions: { findFirst: jest.Mock; create: jest.Mock };
    };
    let windows: EmergencyWindowPort;
    let service: ClinicalEmergencyActionService;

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
            id: 'action-1',
            ...data,
            review_state: 'review_required',
          })),
        },
      };
      windows = {
        currentWindow: jest.fn().mockResolvedValue({ windowId: WINDOW }),
      };
      service = new ClinicalEmergencyActionService(asPrisma(prisma), windows);
    });

    it('FR-011 the stored action carries a 64-hex effect digest bound to the actor', async () => {
      await service.record(TENANT, ACTOR, SCOPE, emergencyDto());
      const data = prisma.clinical_emergency_actions.create.mock.calls[0][0]
        .data as { effect_digest: string };
      expect(data.effect_digest).toMatch(HEX64);
      expect(data.effect_digest).toBe(
        emergencyActionDigest(
          {
            tenantId: TENANT,
            organizationId: SCHOOL,
            actorId: ACTOR,
            intentId: EMERGENCY_INTENT,
          },
          LEARNER,
          emergencyDto(),
        ),
      );
    });

    it('FR-011 a replay by the same actor and content returns the original and writes nothing', async () => {
      prisma.clinical_emergency_actions.findFirst.mockResolvedValue({
        id: 'action-1',
        review_state: 'review_required',
        effect_digest: emergencyActionDigest(
          {
            tenantId: TENANT,
            organizationId: SCHOOL,
            actorId: ACTOR,
            intentId: EMERGENCY_INTENT,
          },
          LEARNER,
          emergencyDto(),
        ),
      });
      const result = await service.record(TENANT, ACTOR, SCOPE, emergencyDto());
      expect(result).toMatchObject({ id: 'action-1', replayed: true });
      expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
    });

    it('FR-011 the same intent id from another actor conflicts and writes nothing', async () => {
      prisma.clinical_emergency_actions.findFirst.mockResolvedValue({
        id: 'action-1',
        review_state: 'review_required',
        effect_digest: emergencyActionDigest(
          {
            tenantId: TENANT,
            organizationId: SCHOOL,
            actorId: ACTOR,
            intentId: EMERGENCY_INTENT,
          },
          LEARNER,
          emergencyDto(),
        ),
      });
      await expect(
        service.record(TENANT, OTHER_ACTOR, SCOPE, emergencyDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.clinical_emergency_actions.create).not.toHaveBeenCalled();
    });
  });

  describe('screening observation', () => {
    let prisma: {
      students: { findFirst: jest.Mock };
      clinical_screening_observations: {
        findFirst: jest.Mock;
        create: jest.Mock;
      };
    };
    let consent: ScreeningConsentPort;
    let protocols: ScreeningProtocolPort;
    let service: ClinicalScreeningService;

    beforeEach(() => {
      prisma = {
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
        },
        clinical_screening_observations: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(async ({ data }) => ({ id: 'obs-1', ...data })),
        },
      };
      consent = {
        hasScreeningConsent: jest
          .fn()
          .mockResolvedValue({ consentReference: 'consent-1' }),
      };
      protocols = {
        approvedUnits: jest.fn().mockResolvedValue(['lines']),
      };
      service = new ClinicalScreeningService(
        asPrisma(prisma),
        consent,
        protocols,
      );
    });

    it('FR-011 a record replay by the same actor and content returns the original', async () => {
      prisma.clinical_screening_observations.findFirst.mockResolvedValue({
        id: 'obs-1',
        organization_id: SCHOOL,
        learner_id: LEARNER,
        version_no: 1,
        observation_group_id: GROUP,
        review_state: 'recorded',
        review_reason_codes: [],
        effect_digest: screeningDigest(
          'clinical-screening.record',
          {
            tenantId: TENANT,
            organizationId: SCHOOL,
            actorId: ACTOR,
            intentId: SCREEN_INTENT,
          },
          LEARNER,
          '',
          0,
          recordDto(),
        ),
      });
      const result = await service.record(TENANT, ACTOR, SCOPE, recordDto());
      expect(result).toMatchObject({ id: 'obs-1', replayed: true });
      expect(
        prisma.clinical_screening_observations.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-011 a record intent reused by another nurse conflicts and writes nothing', async () => {
      prisma.clinical_screening_observations.findFirst.mockResolvedValue({
        id: 'obs-1',
        organization_id: SCHOOL,
        learner_id: LEARNER,
        version_no: 1,
        observation_group_id: GROUP,
        review_state: 'recorded',
        review_reason_codes: [],
        effect_digest: screeningDigest(
          'clinical-screening.record',
          {
            tenantId: TENANT,
            organizationId: SCHOOL,
            actorId: ACTOR,
            intentId: SCREEN_INTENT,
          },
          LEARNER,
          '',
          0,
          recordDto(),
        ),
      });
      await expect(
        service.record(TENANT, 'user-nurse-2', SCOPE, recordDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        prisma.clinical_screening_observations.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-011 a correction replay binds the base version it was made against', async () => {
      prisma.clinical_screening_observations.findFirst.mockResolvedValue({
        id: 'obs-2',
        organization_id: SCHOOL,
        learner_id: LEARNER,
        version_no: 2,
        observation_group_id: GROUP,
        review_state: 'recorded',
        review_reason_codes: [],
        effect_digest: screeningDigest(
          'clinical-screening.correct',
          {
            tenantId: TENANT,
            organizationId: SCHOOL,
            actorId: ACTOR,
            intentId: SCREEN_INTENT_2,
          },
          LEARNER,
          GROUP,
          1,
          correctDto(),
        ),
      });
      await expect(
        service.correct(
          TENANT,
          ACTOR,
          SCOPE,
          GROUP,
          correctDto({ base_version_no: 2 }),
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        prisma.clinical_screening_observations.create,
      ).not.toHaveBeenCalled();
    });
  });
});
