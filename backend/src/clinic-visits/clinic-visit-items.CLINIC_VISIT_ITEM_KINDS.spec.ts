import { ClinicVisitsService } from './clinic-visits.service';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Row `clinic-visit-items.helper:CLINIC_VISIT_ITEM_KINDS` (US-07.1, FR-001). The
 * kind list is the write order of ClinicVisitsService.create: each clinical value
 * supplied is stored as its own clinic_visit_items row inside the visit's
 * transaction, in diagnosis, treatment, prescription order, and an absent value
 * stores nothing. The general visit response carries none of the clinical values.
 */

const WRITE_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const STUDENT = 'stu-a';
const VISIT = '41414141-4141-4141-8141-414141414141';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const createDto = (over: Partial<CreateClinicVisitDto> = {}) =>
  Object.assign(new CreateClinicVisitDto(), {
    intent_id: WRITE_INTENT,
    student_id: STUDENT,
    visit_date: '2026-06-04',
    visit_time: '14:30',
    complaint: 'Headache',
    diagnosis: 'Suspected migraine',
    treatment: 'Rest in a dark room',
    prescription: 'Paracetamol 500 mg',
    ...over,
  });

describe('clinic-visit-items.helper:CLINIC_VISIT_ITEM_KINDS', () => {
  let tx: {
    clinic_visits: { create: jest.Mock };
    clinic_visit_intents: { findFirst: jest.Mock; create: jest.Mock };
    clinic_visit_items: { updateMany: jest.Mock; create: jest.Mock };
  };
  let prisma: {
    clinical_consent_policy_versions: { findFirst: jest.Mock };
    clinic_visit_intents: { findFirst: jest.Mock; create: jest.Mock };
    students: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: ClinicVisitsService;

  beforeEach(() => {
    tx = {
      clinic_visits: {
        create: jest.fn(async ({ data }) => ({ id: VISIT, ...data })),
      },
      clinic_visit_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      clinic_visit_items: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    prisma = {
      clinic_visit_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: '66666666-6666-4666-8666-666666666666',
          version_no: 1,
        }),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT, organization_id: SCHOOL }),
      },
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    };
    service = new ClinicVisitsService(asPrisma(prisma));
  });

  it('stores each supplied clinical value as its own item, in kind order', async () => {
    await service.create(TENANT, createDto(), 'user-nurse-1', SCOPE);
    const kinds = tx.clinic_visit_items.create.mock.calls.map(
      (call) => call[0].data.kind,
    );
    expect(kinds).toEqual(['diagnosis', 'treatment', 'prescription']);
    expect(tx.clinic_visit_items.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      visit_id: VISIT,
      kind: 'diagnosis',
      content: 'Suspected migraine',
    });
  });

  it('an absent clinical value stores no item', async () => {
    await service.create(
      TENANT,
      createDto({ treatment: undefined, prescription: undefined }),
      'user-nurse-1',
      SCOPE,
    );
    const kinds = tx.clinic_visit_items.create.mock.calls.map(
      (call) => call[0].data.kind,
    );
    expect(kinds).toEqual(['diagnosis']);
  });

  it('the general visit row and response carry none of the clinical values', async () => {
    const response = await service.create(
      TENANT,
      createDto(),
      'user-nurse-1',
      SCOPE,
    );
    const visitData = tx.clinic_visits.create.mock.calls[0][0].data;
    expect(visitData).not.toHaveProperty('diagnosis');
    expect(visitData).not.toHaveProperty('treatment');
    expect(visitData).not.toHaveProperty('prescription');
    expect(response).not.toHaveProperty('diagnosis');
    expect(response).not.toHaveProperty('treatment');
    expect(response).not.toHaveProperty('prescription');
  });
});
