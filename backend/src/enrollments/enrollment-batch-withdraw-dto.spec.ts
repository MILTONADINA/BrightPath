import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BatchWithdrawEnrollmentDto } from './dto/batch-withdraw-enrollment.dto';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';

/**
 * Convergence repro, enrollments candidates c1r1 / c1r2 / c1r4 / c2r1-c2r4 on
 * dto/batch-withdraw-enrollment.dto.ts:24-25 (general, low; contract).
 *
 * The single-withdraw DTO requires a non-empty reason capped at 500
 * (withdraw-enrollment.dto.ts:6-8). The batch DTO admits an empty or unbounded
 * reason, which is written into transfer_details of up to 100 rows. The
 * single-withdraw DTO is the control.
 */
const ENROLLMENT_ID = '00000000-0000-4000-8000-0000000000aa';
const INTENT_ID = '00000000-0000-4000-8000-0000000000bb';

const batch = (reason: unknown, extra: Record<string, unknown> = {}) =>
  plainToInstance(BatchWithdrawEnrollmentDto, {
    enrollmentIds: [ENROLLMENT_ID],
    reason,
    effective_date: '2026-11-09',
    intent_id: INTENT_ID,
    ...extra,
  });

describe('c1r1/c2r2 repro: batch withdraw reason has the same bounds as single withdraw (contract)', () => {
  it('control: single withdraw refuses an empty reason', async () => {
    const dto = plainToInstance(WithdrawEnrollmentDto, { reason: '' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('REPRO: batch withdraw refuses an empty reason', async () => {
    expect((await validate(batch(''))).length).toBeGreaterThan(0);
  });

  it('REPRO: batch withdraw caps the reason at 500 characters', async () => {
    expect((await validate(batch('x'.repeat(501)))).length).toBeGreaterThan(0);
  });

  it('batch withdraw refuses a blank (whitespace-only) reason', async () => {
    expect((await validate(batch('   '))).length).toBeGreaterThan(0);
  });

  it('control: batch withdraw admits a normal reason', async () => {
    expect(await validate(batch('moved to another school'))).toHaveLength(0);
  });
});

// FR-009 (feature-22): every withdrawal path requires an explicit effective
// day and an intent id; the batch refuses the request when either is missing.
describe('FR-009 batch withdraw: effective date and intent id are required', () => {
  it('refuses a batch with no effective_date (no server default)', async () => {
    const dto = plainToInstance(BatchWithdrawEnrollmentDto, {
      enrollmentIds: [ENROLLMENT_ID],
      reason: 'moved away',
      intent_id: INTENT_ID,
    });
    expect((await validate(dto)).map((e) => e.property)).toContain(
      'effective_date',
    );
  });

  it('refuses an empty effective_date', async () => {
    expect(
      (await validate(batch('moved away', { effective_date: '' }))).map(
        (e) => e.property,
      ),
    ).toContain('effective_date');
  });

  it('refuses an effective_date that is not YYYY-MM-DD', async () => {
    expect(
      (
        await validate(batch('moved away', { effective_date: '09/11/2026' }))
      ).map((e) => e.property),
    ).toContain('effective_date');
  });

  it('refuses a batch with no intent_id', async () => {
    const dto = plainToInstance(BatchWithdrawEnrollmentDto, {
      enrollmentIds: [ENROLLMENT_ID],
      reason: 'moved away',
      effective_date: '2026-11-09',
    });
    expect((await validate(dto)).map((e) => e.property)).toContain('intent_id');
  });

  it('refuses an intent_id that is not a UUID', async () => {
    expect(
      (await validate(batch('moved away', { intent_id: 'not-a-uuid' }))).map(
        (e) => e.property,
      ),
    ).toContain('intent_id');
  });

  it('accepts a complete batch', async () => {
    expect(await validate(batch('moved away'))).toHaveLength(0);
  });
});
