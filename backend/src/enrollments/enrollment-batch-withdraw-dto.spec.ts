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

const batch = (reason: unknown) =>
  plainToInstance(BatchWithdrawEnrollmentDto, {
    enrollmentIds: [ENROLLMENT_ID],
    reason,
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

  it('control: batch withdraw admits a normal reason', async () => {
    expect(await validate(batch('moved to another school'))).toHaveLength(0);
  });
});
