import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { upsertClinicVisit } from './sync-clinic.runner';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { validateSyncDto } from './sync-upsert.helpers';

/**
 * Data-loss regression suite for the offline clinic-visit sync UPDATE branch.
 *
 * The bug: `upsertClinicVisit` built ONE create-shaped payload (`diagnosis ??
 * null`, `treatment ?? null`, …) and applied it verbatim on UPDATE, so a device
 * syncing a partial edit NULLED every clinical field it did not mention —
 * diagnosis, treatment, prescription, vitals, referral, notes. That is
 * irreversible destruction of a medical record.
 *
 * The DTOs are built through the REAL `validateSyncDto` pipeline
 * (plainToInstance + class-validator) so the tests prove the actual
 * absent-vs-explicit-null semantics the runner sees in production, not a
 * hand-rolled object literal.
 */
describe('upsertClinicVisit — UPDATE must not destroy omitted clinical fields', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const USER = '22222222-2222-4222-8222-222222222222';
  const STUDENT = '33333333-3333-4333-8333-333333333333';
  const VISIT = '44444444-4444-4444-8444-444444444444';

  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: {
      findFirst: jest.Mock;
      update: jest.Mock;
      updateManyAndReturn: jest.Mock;
      create: jest.Mock;
    };
  };
  let audit: { log: jest.Mock };

  const dto = (raw: Record<string, unknown>) =>
    validateSyncDto(SyncPushClinicVisitDto, {
      id: VISIT,
      student_id: STUDENT,
      complaint: 'headache',
      visit_date: '2026-06-09',
      ...raw,
    });

  /** The stored row a partial sync must NOT wipe. */
  const storedVisit = () => ({
    id: VISIT,
    tenant_id: TENANT,
    student_id: STUDENT,
    complaint: 'headache',
    diagnosis: 'migraine',
    treatment: 'rest in darkened room',
    prescription: 'paracetamol 500mg',
    temperature: 37.4,
    blood_pressure: '118/76',
    weight: 42.5,
    referred_to: 'St. Mary district hospital',
    notes: 'parent notified by phone at 14:05',
    return_to_class: false,
    status: 'observation',
    updated_at: new Date('2026-05-01T00:00:00Z'),
  });

  const run = async (raw: Record<string, unknown>) =>
    upsertClinicVisit(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      await dto({
        _base_updated_at: '2026-05-01T00:00:00.000Z',
        ...raw,
      }),
      USER,
      TENANT,
    );

  const updateData = () =>
    prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].data as Record<
      string,
      unknown
    >;

  beforeEach(() => {
    prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      clinic_visits: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest
          .fn()
          .mockResolvedValue({ updated_at: new Date('2026-06-01T00:00:00Z') }),
        updateManyAndReturn: jest
          .fn()
          .mockResolvedValue([
            { id: VISIT, updated_at: new Date('2026-06-01T00:00:00Z') },
          ]),
        create: jest.fn().mockResolvedValue({
          id: VISIT,
          updated_at: new Date('2026-06-01T00:00:00Z'),
        }),
      },
    };
    audit = { log: jest.fn() };
  });

  // ---- the data-loss regression itself ----

  it('does NOT write any clinical column the partial payload omitted', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());

    // The device only changed the disposition. Everything else is untouched.
    const res = await run({ status: 'discharged' });

    expect(res.created).toBe(false);
    const data = updateData();
    for (const col of [
      'diagnosis',
      'treatment',
      'prescription',
      'temperature',
      'blood_pressure',
      'weight',
      'referred_to',
      'return_to_class',
      'notes',
    ]) {
      // Key absent entirely ⇒ Prisma leaves the stored value alone. Before the
      // fix each of these was present with the value `null`.
      expect(data).not.toHaveProperty(col);
    }
    expect(data.status).toBe('discharged');
  });

  it('never sends null for an omitted clinical column (explicit null-wipe guard)', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());
    await run({});
    const data = updateData();
    const nulled = Object.entries(data)
      .filter(([, v]) => v === null)
      .map(([k]) => k);
    expect(nulled).toEqual([]);
  });

  // ---- but a genuine clear must still work ----

  it('writes an EXPLICIT null (nurse cleared the field) — absent !== null', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());
    await run({ diagnosis: null, referred_to: null });
    const data = updateData();
    expect(data).toHaveProperty('diagnosis', null);
    expect(data).toHaveProperty('referred_to', null);
    // …while a sibling field the payload never mentioned is still untouched.
    expect(data).not.toHaveProperty('treatment');
  });

  // ---- falsy-but-real values must not be dropped by a truthiness test ----

  it('keeps falsy-but-real values (weight 0, return_to_class false, notes "")', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());
    await run({ weight: 0, return_to_class: false, notes: '' });
    const data = updateData();
    expect(data).toHaveProperty('weight', 0);
    expect(data).toHaveProperty('return_to_class', false);
    expect(data).toHaveProperty('notes', '');
  });

  // ---- NOT NULL columns ----

  it('never writes status=null (NOT NULL column) — leaves the stored disposition', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());
    await run({ status: null });
    expect(updateData()).not.toHaveProperty('status');
  });

  it('always writes the required visit_date and writes visit_time when supplied', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());
    await run({});
    expect(updateData().visit_date).toEqual(new Date('2026-06-09T00:00:00Z'));
    expect(updateData()).not.toHaveProperty('visit_time');

    prisma.clinic_visits.updateManyAndReturn.mockClear();
    await run({ visit_date: '2026-06-09', visit_time: '14:30' });
    expect(updateData().visit_date).toEqual(new Date('2026-06-09T00:00:00Z'));
    expect(updateData().visit_time).toEqual(new Date('1970-01-01T14:30:00Z'));
  });

  // ---- required + server-derived fields still applied on UPDATE ----

  it('always applies the required + server-derived columns on UPDATE', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(storedVisit());
    await run({ complaint: 'headache worsened' });
    const data = updateData();
    expect(data.student_id).toBe(STUDENT);
    expect(data.complaint).toBe('headache worsened');
    expect(data.attended_by).toBe(USER);
    expect(data.updated_at).toBeInstanceOf(Date);
    // tenant_id is never client-writable on the update path.
    expect(data).not.toHaveProperty('tenant_id');
    // A soft-deleted visit stays soft-deleted (BDB-5).
    expect(data).not.toHaveProperty('deleted_at');
  });

  // ---- the CREATE branch keeps its null defaults (nothing to lose) ----

  it('rejects an omitted visit date even if a caller bypasses DTO validation', async () => {
    const invalid = {
      id: VISIT,
      student_id: STUDENT,
      complaint: 'headache',
    } as SyncPushClinicVisitDto;
    await expect(
      upsertClinicVisit(
        prisma as unknown as PrismaService,
        audit as unknown as AuditService,
        invalid,
        USER,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
  });

  it('CREATE still coalesces absent optionals to the column defaults', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(null);
    const res = await run({ _base_updated_at: undefined });
    expect(res.created).toBe(true);
    const data = prisma.clinic_visits.create.mock.calls[0][0].data as Record<
      string,
      unknown
    >;
    expect(data).toMatchObject({
      id: VISIT,
      tenant_id: TENANT,
      attended_by: USER,
      visit_date: new Date('2026-06-09T00:00:00Z'),
      diagnosis: null,
      treatment: null,
      prescription: null,
      temperature: null,
      blood_pressure: null,
      weight: null,
      referred_to: null,
      notes: null,
      return_to_class: true,
      status: 'observation',
    });
    expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
  });
});
