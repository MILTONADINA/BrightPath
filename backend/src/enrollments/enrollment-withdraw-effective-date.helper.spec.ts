import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import {
  resolveWithdrawEffectiveDate,
  withdrawalTransferDetails,
} from './enrollment-withdraw-effective-date.helper';

// BP-PROGRESSION-WITHDRAW-001: a withdrawal carries an effective day (tenant-local,
// not in the future) and a reason. Both are stored with the row.

const TZ = 'Africa/Nairobi';

function localDay(offsetDays: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(
    new Date(Date.now() + offsetDays * 86_400_000),
  );
}

function prisma() {
  return {
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: TZ }) },
  };
}

describe('resolveWithdrawEffectiveDate', () => {
  it('has no server default: an empty effective date is refused as not a calendar date', async () => {
    await expect(
      resolveWithdrawEffectiveDate(prisma() as never, 'tenant-1', ''),
    ).rejects.toThrow('effective_date is not a valid calendar date');
  });

  it('accepts today and any earlier day', async () => {
    await expect(
      resolveWithdrawEffectiveDate(prisma() as never, 'tenant-1', localDay(0)),
    ).resolves.toBe(localDay(0));
    await expect(
      resolveWithdrawEffectiveDate(prisma() as never, 'tenant-1', '2026-01-15'),
    ).resolves.toBe('2026-01-15');
  });

  it('refuses a day after today in the tenant timezone', async () => {
    await expect(
      resolveWithdrawEffectiveDate(prisma() as never, 'tenant-1', localDay(1)),
    ).rejects.toThrow('Withdrawal effective date cannot be after today');
  });

  it('refuses a value that is not a real calendar day', async () => {
    await expect(
      resolveWithdrawEffectiveDate(prisma() as never, 'tenant-1', '2026-02-30'),
    ).rejects.toThrow('effective_date is not a valid calendar date');
  });
});

describe('withdrawalTransferDetails', () => {
  it('records the reason, the recording time and the effective day', async () => {
    const details = await withdrawalTransferDetails(
      prisma() as never,
      'tenant-1',
      'Moved to another district',
      '2026-01-15',
    );
    expect(details).toEqual({
      withdrawal_reason: 'Moved to another district',
      withdrawn_at: expect.any(String),
      withdrawal_effective_date: '2026-01-15',
    });
  });
});

describe('WithdrawEnrollmentDto', () => {
  const dto = (body: Record<string, unknown>) =>
    validate(plainToInstance(WithdrawEnrollmentDto, body));

  it('requires a reason', async () => {
    expect((await dto({})).map((e) => e.property)).toContain('reason');
    expect((await dto({ reason: '' })).length).toBeGreaterThan(0);
  });

  it('refuses a reason that is only whitespace', async () => {
    expect((await dto({ reason: '   ' })).length).toBeGreaterThan(0);
  });

  it('refuses a reason over 500 characters', async () => {
    expect((await dto({ reason: 'x'.repeat(501) })).length).toBeGreaterThan(0);
  });

  it('requires an effective date: a reason alone is refused (no server default)', async () => {
    expect((await dto({ reason: 'Moved' })).map((e) => e.property)).toContain(
      'effective_date',
    );
  });

  it('refuses an empty effective date', async () => {
    expect(
      (await dto({ reason: 'Moved', effective_date: '' })).map(
        (e) => e.property,
      ),
    ).toContain('effective_date');
  });

  it('accepts an effective date in YYYY-MM-DD form', async () => {
    expect(
      await dto({ reason: 'Moved', effective_date: '2026-11-01' }),
    ).toHaveLength(0);
  });

  it('refuses an effective date in any other form', async () => {
    expect(
      (await dto({ reason: 'Moved', effective_date: '01/11/2026' })).map(
        (e) => e.property,
      ),
    ).toContain('effective_date');
  });
});
