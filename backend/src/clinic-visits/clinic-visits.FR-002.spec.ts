import { Test, TestingModule } from '@nestjs/testing';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ClinicVisitsService } from './clinic-visits.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';

/**
 * FR-002 / LB-07 (BP-HEALTH-ENCOUNTER-001): the legacy clinic-visit record and
 * change paths write clinical content only under the school's published
 * consent/assent policy. With no published version they refuse with a registered
 * code and write nothing; with one, a new visit is stamped with that version.
 */

const WRITE_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

const TENANT = 'tenant-1';
const SCHOOL = 'school-1';
const STUDENT = 'stu-1';
const VISIT = 'cv-fr002';
const POLICY = '66666666-6666-4666-8666-666666666666';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const createDto = () =>
  Object.assign(new CreateClinicVisitDto(), {
    intent_id: WRITE_INTENT,
    student_id: STUDENT,
    complaint: 'Headache',
    visit_date: '2026-06-04',
    diagnosis: 'Suspected migraine',
  });

const updateDto = () =>
  Object.assign(new UpdateClinicVisitDto(), {
    intent_id: WRITE_INTENT,
    diagnosis: 'Tension headache',
  });

describe('FR-002 legacy clinic visit consent/assent policy gate', () => {
  let service: ClinicVisitsService;
  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: {
      create: jest.Mock;
      findFirst: jest.Mock;
      updateManyAndReturn: jest.Mock;
    };
    clinic_visit_intents: { findFirst: jest.Mock; create: jest.Mock };
    clinic_visit_items: { create: jest.Mock; updateMany: jest.Mock };
    clinical_consent_policy_versions: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: STUDENT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      },
      clinic_visits: {
        create: jest.fn(async ({ data }) => ({
          id: VISIT,
          version_no: 1,
          deleted_at: null,
          created_at: new Date('2026-06-04T10:00:00.000Z'),
          updated_at: new Date('2026-06-04T10:00:00.000Z'),
          ...data,
        })),
        findFirst: jest.fn().mockResolvedValue({
          id: VISIT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: STUDENT,
          deleted_at: null,
        }),
        updateManyAndReturn: jest.fn().mockResolvedValue([{ id: VISIT }]),
      },
      clinic_visit_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      clinic_visit_items: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClinicVisitsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ClinicVisitsService);
  });

  it('FR-002 with no published policy a legacy visit create is refused and writes nothing', async () => {
    const attempt = service.create(TENANT, createDto(), 'user-nurse-1', SCOPE);
    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.CLINICAL_CONSENT_POLICY_MISSING,
    });
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_items.create).not.toHaveBeenCalled();
  });

  it('FR-002 with no published policy a legacy visit change is refused and writes nothing', async () => {
    await expect(
      service.update(TENANT, VISIT, updateDto(), SCOPE, WRITE_ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.CLINICAL_CONSENT_POLICY_MISSING,
    });
    expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('FR-002 with a published policy a new legacy visit is recorded with that policy version id', async () => {
    prisma.clinical_consent_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      version_no: 1,
    });
    await service.create(TENANT, createDto(), 'user-nurse-1', SCOPE);
    const data = prisma.clinic_visits.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      consent_policy_version_id: POLICY,
    });
    expect(
      prisma.clinical_consent_policy_versions.findFirst.mock.calls[0][0],
    ).toMatchObject({
      where: { tenant_id: TENANT, organization_id: SCHOOL },
      orderBy: { version_no: 'desc' },
    });
  });
});
