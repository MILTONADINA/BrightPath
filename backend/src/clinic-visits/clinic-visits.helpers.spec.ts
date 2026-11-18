import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildClinicVisitCreateData,
  buildClinicVisitUpdateData,
  upsertClinicVisitById,
} from './clinic-visits.helpers';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';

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

describe('BPA-CLINICAL D3', () => {
  const visit = (over: Partial<CreateClinicVisitDto> = {}) =>
    Object.assign(new CreateClinicVisitDto(), {
      intent_id: '5f0c2a10-0000-4000-8000-0000000000a1',
      student_id: 'stu-1',
      complaint: 'Headache',
      visit_date: '2026-06-04',
      ...over,
    });

  it('BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration', () => {
    // A visit that names a prescription never becomes an order or a dose: the
    // visit row carries no order or administration column, and the prescription
    // text is not written onto the row at all.
    const created = buildClinicVisitCreateData(
      'tenant-1',
      'school-1',
      visit({ prescription: 'SENTINEL-RX', treatment: 'SENTINEL-TX' }),
      'nurse-1',
    );
    const updated = buildClinicVisitUpdateData({
      prescription: 'SENTINEL-RX',
    });
    for (const data of [created, updated]) {
      for (const key of [
        'order_id',
        'order_version_no',
        'order_group_id',
        'administered_by',
        'medication_ref',
        'prescription',
        'treatment',
      ]) {
        expect(data).not.toHaveProperty(key);
      }
      expect(JSON.stringify(data)).not.toContain('SENTINEL');
    }
  });

  it('BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion', () => {
    // A measured value (a screening-like observation) never sets a diagnosis,
    // moves the disposition or excludes the learner from class on its own.
    const created = buildClinicVisitCreateData(
      'tenant-1',
      'school-1',
      visit({ temperature: 41.5 }),
      'nurse-1',
    );
    expect(created.status).toBe('observation');
    expect(created.return_to_class).toBe(true);
    expect(created).not.toHaveProperty('diagnosis');
    const updated = buildClinicVisitUpdateData({ temperature: 41.5 });
    expect(updated.temperature).toBe(41.5);
    for (const key of ['status', 'return_to_class', 'diagnosis']) {
      expect(updated).not.toHaveProperty(key);
    }
  });
});
