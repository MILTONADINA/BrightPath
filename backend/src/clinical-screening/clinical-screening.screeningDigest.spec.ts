import { ConflictException } from '@nestjs/common';
import { ClinicalScreeningService } from './clinical-screening.service';
import type {
  ScreeningConsentPort,
  ScreeningProtocolPort,
} from './clinical-screening.ports';
import { RecordScreeningObservationDto } from './dto/screening-observation.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Row `clinical-screening.review.helper:screeningDigest` (FR-006, FR-011). The
 * digest is built in the real write of ClinicalScreeningService.record: a replayed
 * intent matches only the same protocol, version, unit and measured value, and a
 * reused intent with any other measurement conflicts without writing.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-nurse-1';
const LEARNER = 'stu-a';
const INTENT = '31313131-3131-4313-8313-313131313131';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const recordDto = (over: Partial<RecordScreeningObservationDto> = {}) =>
  Object.assign(new RecordScreeningObservationDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    protocol_id: 'vision-snellen',
    protocol_version: 2,
    measured_value: 6,
    measured_unit: 'lines',
    ...over,
  });

describe('clinical-screening.review.helper:screeningDigest', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinical_screening_observations: {
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };
  let consent: ScreeningConsentPort;
  let protocols: ScreeningProtocolPort;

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
    protocols = { approvedUnits: jest.fn().mockResolvedValue(['lines']) };
  });

  const service = () =>
    new ClinicalScreeningService(asPrisma(prisma), consent, protocols);

  it('the stored observation carries a 64-hex digest of the measured content', async () => {
    await service().record(TENANT, ACTOR, SCOPE, recordDto());
    const data = prisma.clinical_screening_observations.create.mock.calls[0][0]
      .data as { effect_digest: string };
    expect(data.effect_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('a different measured value under the same intent conflicts and writes nothing', async () => {
    await service().record(TENANT, ACTOR, SCOPE, recordDto());
    const stored = prisma.clinical_screening_observations.create.mock
      .calls[0][0].data as Record<string, unknown>;
    prisma.clinical_screening_observations.findFirst.mockResolvedValue({
      id: 'obs-1',
      ...stored,
    });
    await expect(
      service().record(TENANT, ACTOR, SCOPE, recordDto({ measured_value: 9 })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_screening_observations.create).toHaveBeenCalledTimes(
      1,
    );
  });
});
