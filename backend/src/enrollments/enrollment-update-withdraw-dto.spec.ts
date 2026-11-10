import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateEnrollmentDto } from './dto/bulk-enroll.dto';

// FR-009 (feature-22): the generic PATCH withdrawal is a withdrawal path. It
// requires the same effective day and an intent id as POST .../withdraw.

const INTENT_ID = '00000000-0000-4000-8000-0000000000cc';

const dto = (body: Record<string, unknown>) =>
  validate(plainToInstance(UpdateEnrollmentDto, body));

const properties = async (body: Record<string, unknown>) =>
  (await dto(body)).map((e) => e.property);

describe('FR-009 PATCH withdrawal: effective date and intent id', () => {
  it('refuses status withdrawn with no withdrawal_date (no server default)', async () => {
    expect(
      await properties({ status: 'withdrawn', intent_id: INTENT_ID }),
    ).toContain('withdrawal_date');
  });

  it('refuses status withdrawn with an empty withdrawal_date', async () => {
    expect(
      await properties({
        status: 'withdrawn',
        withdrawal_date: '',
        intent_id: INTENT_ID,
      }),
    ).toContain('withdrawal_date');
  });

  it('accepts a dated instant, which the helper reduces to its tenant-local day', async () => {
    expect(
      await dto({
        status: 'withdrawn',
        withdrawal_date: '2026-02-03T00:00:00+03:00',
        withdrawal_reason: 'Moved',
        intent_id: INTENT_ID,
      }),
    ).toHaveLength(0);
  });

  it('refuses a withdrawal_date that is not a date at all', async () => {
    expect(
      await properties({
        status: 'withdrawn',
        withdrawal_date: 'not-a-date',
        intent_id: INTENT_ID,
      }),
    ).toContain('withdrawal_date');
  });

  it('refuses status withdrawn with no intent_id', async () => {
    expect(
      await properties({ status: 'withdrawn', withdrawal_date: '2026-01-15' }),
    ).toContain('intent_id');
  });

  it('refuses status withdrawn with an intent_id that is not a UUID', async () => {
    expect(
      await properties({
        status: 'withdrawn',
        withdrawal_date: '2026-01-15',
        intent_id: 'not-a-uuid',
      }),
    ).toContain('intent_id');
  });

  it('accepts a complete withdrawal', async () => {
    expect(
      await dto({
        status: 'withdrawn',
        withdrawal_date: '2026-01-15',
        withdrawal_reason: 'Moved',
        intent_id: INTENT_ID,
      }),
    ).toHaveLength(0);
  });

  it('refuses status withdrawn with no withdrawal_reason (no "Not specified" default)', async () => {
    expect(
      await properties({
        status: 'withdrawn',
        withdrawal_date: '2026-01-15',
        intent_id: INTENT_ID,
      }),
    ).toContain('withdrawal_reason');
  });

  it('refuses status withdrawn with a blank withdrawal_reason', async () => {
    expect(
      await properties({
        status: 'withdrawn',
        withdrawal_date: '2026-01-15',
        withdrawal_reason: '   ',
        intent_id: INTENT_ID,
      }),
    ).toContain('withdrawal_reason');
  });

  it('does not ask for a withdrawal date or intent on a non-withdrawal update', async () => {
    expect(await dto({ status: 'completed' })).toHaveLength(0);
    expect(await dto({ status: 'enrolled' })).toHaveLength(0);
  });
});
