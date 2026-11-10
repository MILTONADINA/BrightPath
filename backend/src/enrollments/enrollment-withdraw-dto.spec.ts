import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';

// FR-009 (feature-22): the single withdrawal requires a reason, an effective
// day and a UUID v4 intent id on every request; there is no default for any of
// them (the reason no longer falls back to "Not specified").

const INTENT = '00000000-0000-4000-8000-0000000000bb';

const withdraw = (extra: Record<string, unknown>) =>
  plainToInstance(WithdrawEnrollmentDto, {
    reason: 'moved away',
    effective_date: '2026-11-09',
    intent_id: INTENT,
    ...extra,
  });

describe('WithdrawEnrollmentDto (FR-009)', () => {
  it('admits a complete withdrawal', async () => {
    expect(await validate(withdraw({}))).toHaveLength(0);
  });

  it('refuses a request with no intent_id', async () => {
    const dto = withdraw({ intent_id: undefined });
    expect((await validate(dto)).map((e) => e.property)).toContain('intent_id');
  });

  it('refuses an intent_id that is not a UUID v4', async () => {
    const dto = withdraw({ intent_id: 'not-a-uuid' });
    expect((await validate(dto)).map((e) => e.property)).toContain('intent_id');
  });

  it('refuses a missing reason (no "Not specified" default)', async () => {
    const dto = withdraw({ reason: undefined });
    expect((await validate(dto)).map((e) => e.property)).toContain('reason');
  });

  it('refuses a blank reason', async () => {
    expect(await validate(withdraw({ reason: '   ' }))).not.toHaveLength(0);
  });
});
