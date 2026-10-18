import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePaymentPlanDto } from './create-payment-plan.dto';

/**
 * Regression guard for audit finding F-019 (MEDIUM): installmentsCount had no
 * upper bound and no integer check, so a single request could enqueue an
 * unbounded number of payment_installments rows inside one $transaction. It is
 * now capped at 60 (5 years of monthly) and required to be an integer.
 */
describe('CreatePaymentPlanDto.installmentsCount bounds (F-019)', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  async function planErrors(installmentsCount: unknown) {
    const dto = plainToInstance(CreatePaymentPlanDto, {
      studentId: UUID,
      totalAmount: '12000.00',
      installmentsCount,
      frequency: 'monthly',
      startDate: '2026-03-01',
      currency: 'KES',
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'installmentsCount');
  }

  it('rejects installmentsCount above the 60 cap', async () => {
    expect(await planErrors(61)).toBe(true);
  });

  it('rejects a non-integer installmentsCount', async () => {
    expect(await planErrors(12.5)).toBe(true);
  });

  it('rejects installmentsCount below 1', async () => {
    expect(await planErrors(0)).toBe(true);
  });

  it('accepts a valid installmentsCount at the boundary (60)', async () => {
    expect(await planErrors(60)).toBe(false);
  });

  it('accepts a normal installmentsCount (12)', async () => {
    expect(await planErrors(12)).toBe(false);
  });
});

/**
 * Regression guard: frequency must be one of the three cadences the service
 * actually implements (monthly|weekly|termly). An unconstrained free string let
 * a caller persist a billable plan whose entire schedule was due on day one
 * because none of the service's date-arithmetic branches matched.
 */
describe('CreatePaymentPlanDto.frequency @IsIn', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  async function freqErrors(frequency: unknown) {
    const dto = plainToInstance(CreatePaymentPlanDto, {
      studentId: UUID,
      totalAmount: '12000.00',
      installmentsCount: 12,
      frequency,
      startDate: '2026-03-01',
      currency: 'KES',
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'frequency');
  }

  it.each(['monthly', 'weekly', 'termly'])(
    'accepts the implemented cadence %s',
    async (freq) => {
      expect(await freqErrors(freq)).toBe(false);
    },
  );

  it.each(['daily', 'quarterly', 'annually', '', 'Monthly'])(
    'rejects the unsupported cadence %s',
    async (freq) => {
      expect(await freqErrors(freq)).toBe(true);
    },
  );

  it('rejects a non-string frequency', async () => {
    expect(await freqErrors(123)).toBe(true);
  });
});

/**
 * Regression guard: currency used to allow up to 10 characters, but the
 * settlement path copies the plan's currency into payments.currency, which is
 * VARCHAR(3). A 4-to-10 character code was accepted here, stored on the
 * unbounded TEXT plan column, and then blew up every settlement INSERT — the
 * plan became permanently unsettleable. Constrain the shape at the boundary.
 */
describe('CreatePaymentPlanDto.currency ISO 4217 shape', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  async function currencyDto(currency: unknown) {
    const dto = plainToInstance(CreatePaymentPlanDto, {
      studentId: UUID,
      totalAmount: '12000.00',
      installmentsCount: 12,
      frequency: 'monthly',
      startDate: '2026-03-01',
      currency,
    });
    const errors = await validate(dto);
    return { dto, failed: errors.some((e) => e.property === 'currency') };
  }

  it.each(['KES', 'USD', 'NGN', 'ZAR', 'GHS', 'XOF'])(
    'accepts the ISO code %s',
    async (code) => {
      expect((await currencyDto(code)).failed).toBe(false);
    },
  );

  it.each(['KENYAN SHILLING', 'SHILLING', 'KESX', 'KE', '', 'K3S', 'US$'])(
    'rejects the unstorable currency %s',
    async (code) => {
      expect((await currencyDto(code)).failed).toBe(true);
    },
  );

  it('rejects a non-string currency', async () => {
    expect((await currencyDto(123)).failed).toBe(true);
  });

  it('normalizes padded lower-case input instead of 400ing on it', async () => {
    const { dto, failed } = await currencyDto('  kes ');
    expect(failed).toBe(false);
    expect(dto.currency).toBe('KES');
  });
});

describe('CreatePaymentPlanDto.startDate calendar-day contract', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';
  const errorsFor = (startDate: string) =>
    validate(
      plainToInstance(CreatePaymentPlanDto, {
        studentId: UUID,
        totalAmount: '100.00',
        installmentsCount: 2,
        frequency: 'monthly',
        startDate,
        currency: 'KES',
      }),
    );

  it.each(['2026-02-30', '2026-03-01T00:00:00Z'])(
    'rejects non-calendar-day input %s',
    async (startDate) => {
      const errors = await errorsFor(startDate);
      expect(errors.some((error) => error.property === 'startDate')).toBe(true);
    },
  );

  it('accepts a real Gregorian day', async () => {
    expect(await errorsFor('2026-02-28')).toEqual([]);
  });
});
