import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateClinicVisitDto, VisitStatus } from './create-clinic-visit.dto';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

// Every create carries an intent id (FR-011) unless a case overrides it.
async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateClinicVisitDto, {
    intent_id: WRITE_INTENT,
    ...payload,
  });
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

describe('CreateClinicVisitDto', () => {
  it('FR-011 requires an intent_id on every create', async () => {
    expect(
      await errorsFor({
        intent_id: undefined,
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
      }),
    ).toContain('intent_id');
  });

  it('FR-011 requires intent_id to be a UUID', async () => {
    expect(
      await errorsFor({
        intent_id: 'not-a-uuid',
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
      }),
    ).toContain('intent_id');
  });

  it('accepts a minimal valid payload', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
      }),
    ).toEqual([]);
  });

  it('requires the tenant-local visit date instead of guessing from DB time', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, complaint: 'Headache' }),
    ).toContain('visit_date');
  });

  it('accepts a full valid payload', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'Fever',
        status: VisitStatus.REFERRED,
        visit_date: '2026-06-04',
        visit_time: '14:30',
        diagnosis: 'Flu',
        treatment: 'Rest',
        prescription: 'Paracetamol',
        temperature: 37.5,
        blood_pressure: '120/80',
        weight: 42.5,
        referred_to: 'City Hospital',
        return_to_class: false,
        notes: 'n',
      }),
    ).toEqual([]);
  });

  it('rejects attended_by because the authenticated caller is stamped server-side', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
        attended_by: STUDENT,
      }),
    ).toContain('attended_by');
  });

  it('requires student_id to be a UUID', async () => {
    expect(
      await errorsFor({ student_id: 'not-a-uuid', complaint: 'x' }),
    ).toContain('student_id');
  });

  it('requires a non-empty complaint', async () => {
    expect(await errorsFor({ student_id: STUDENT })).toContain('complaint');
    expect(await errorsFor({ student_id: STUDENT, complaint: '' })).toContain(
      'complaint',
    );
  });

  it('rejects an unknown status', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, complaint: 'x', status: 'bogus' }),
    ).toContain('status');
  });

  it('rejects out-of-range temperature and >1 decimal', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, complaint: 'x', temperature: 99 }),
    ).toContain('temperature');
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'x',
        temperature: 37.55,
      }),
    ).toContain('temperature');
  });

  it('rejects out-of-range weight', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, complaint: 'x', weight: 999 }),
    ).toContain('weight');
  });

  it('rejects a malformed visit_time', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'x',
        visit_time: '25:00',
      }),
    ).toContain('visit_time');
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'x',
        visit_time: 'noon',
      }),
    ).toContain('visit_time');
  });

  it('rejects a non-ISO visit_date', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'x',
        visit_date: '04/06/2026',
      }),
    ).toContain('visit_date');
  });

  it('rejects an over-long blood_pressure', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'x',
        blood_pressure: 'x'.repeat(21),
      }),
    ).toContain('blood_pressure');
  });

  it('rejects unknown (non-whitelisted) fields', async () => {
    const errs = await errorsFor({
      student_id: STUDENT,
      complaint: 'x',
      tenant_id: STUDENT,
      evil: 1,
    });
    expect(errs.length).toBeGreaterThan(0);
  });

  // R9-22: the Flutter online POST mints a client UUID and sends it as `id` for
  // offline idempotency (mirroring CreateSecurityRoundDto). Before the fix the
  // DTO had no `id`, so forbidNonWhitelisted made EVERY online clinic-visit save
  // 400, silently falling back to the offline queue ("Saved offline" while
  // online). The id must now be an ACCEPTED, optional UUID.
  it('accepts an optional client-supplied id (offline idempotency)', async () => {
    expect(
      await errorsFor({
        id: '22222222-2222-4222-8222-222222222222',
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
      }),
    ).toEqual([]);
  });

  it('is valid with no id at all (id is optional)', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
      }),
    ).toEqual([]);
  });

  it('rejects a non-UUID id', async () => {
    expect(
      await errorsFor({
        id: 'not-a-uuid',
        student_id: STUDENT,
        complaint: 'x',
      }),
    ).toContain('id');
  });
});

describe('BPA-CLINICAL D3', () => {
  it('BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order', async () => {
    const visit = {
      student_id: STUDENT,
      complaint: 'Headache',
      visit_date: '2026-06-04',
    };
    expect(await errorsFor(visit)).toEqual([]);
    // A nurse visit cannot carry an order, a prescriber, an order version or a
    // dose: every such field is rejected by the whitelist.
    for (const field of [
      'medication_ref',
      'dose_instruction_ref',
      'safety_review_ref',
      'prescriber_actor_id',
      'order_group_id',
      'order_version',
      'dose',
      'dosage',
    ]) {
      expect(await errorsFor({ ...visit, [field]: 'x' })).toContain(field);
    }
  });
});
