import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { upsertClinicVisitById } from './clinic-visits.helpers';

const TENANT = 'tenant-1';
const CLIENT_ID = '33333333-3333-4333-8333-333333333333';

/** The stored row AFTER a nurse PATCHed the visit (referral recorded). */
const editedRow = () => ({
  id: CLIENT_ID,
  tenant_id: TENANT,
  organization_id: 'school-1',
  student_id: 'stu-1',
  complaint: 'Headache',
  diagnosis: 'suspected concussion',
  treatment: 'cold compress',
  prescription: 'paracetamol 500mg',
  temperature: new Prisma.Decimal('37.5'),
  blood_pressure: null,
  weight: null,
  referred_to: 'City Hospital',
  return_to_class: false,
  attended_by: 'nurse-1',
  notes: null,
  status: 'referred',
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T11:00:00.000Z'),
});

/** The original create payload the device replays from its sync queue. */
const createPayload = (): Prisma.clinic_visitsCreateInput => ({
  tenant_id: TENANT,
  student_id: 'stu-1',
  complaint: 'Headache',
  status: 'observation',
  diagnosis: null,
  treatment: null,
  prescription: null,
  referred_to: null,
  return_to_class: true,
});

describe('upsertClinicVisitById', () => {
  let prisma: {
    clinic_visits: { findFirst: jest.Mock; update: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      clinic_visits: { findFirst: jest.fn(), update: jest.fn() },
    };
  });

  it('stamps the client id and defers to create when no row exists', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(null);
    const data = createPayload();
    const res = await upsertClinicVisitById(
      prisma as unknown as PrismaService,
      TENANT,
      'school-1',
      CLIENT_ID,
      data,
    );
    expect(res).toBeNull();
    expect(data.id).toBe(CLIENT_ID);
    // the existence probe is tenant-scoped: a guessed id can't cross tenants
    expect(prisma.clinic_visits.findFirst).toHaveBeenCalledWith({
      where: { id: CLIENT_ID, tenant_id: TENANT },
    });
  });

  // Regression: the replay must NOT re-apply the create payload over clinical
  // edits made after the original (response-lost) POST committed.
  it('returns the stored row untouched on replay — never overwrites later edits', async () => {
    const stored = editedRow();
    prisma.clinic_visits.findFirst.mockResolvedValue(stored);
    const res = await upsertClinicVisitById(
      prisma as unknown as PrismaService,
      TENANT,
      'school-1',
      CLIENT_ID,
      createPayload(),
    );
    expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
    expect(res).toBe(stored);
    expect(res?.diagnosis).toBe('suspected concussion');
    expect(res?.referred_to).toBe('City Hospital');
    expect(res?.status).toBe('referred');
    expect(res?.return_to_class).toBe(false);
  });
});
