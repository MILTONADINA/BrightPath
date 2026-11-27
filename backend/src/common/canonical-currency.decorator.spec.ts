import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IsCanonicalCurrencyCode } from './canonical-currency.decorator';
import { IsExactMoney } from './exact-money.decorator';
import {
  directionOf,
  isolateIdentifier,
  localeActivation,
} from './ux/ux-locale-policy.helper';

class CurrencyInput {
  @IsCanonicalCurrencyCode()
  currency!: string;
}

describe('IsCanonicalCurrencyCode', () => {
  it('trims and uppercases a supported currency before validation', async () => {
    const dto = plainToInstance(CurrencyInput, { currency: ' kes ' });
    expect(dto.currency).toBe('KES');
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['ZZZ', 'US', '', 123, null])(
    'rejects unsupported input %p',
    async (currency) => {
      const dto = plainToInstance(CurrencyInput, { currency });
      await expect(validate(dto)).resolves.not.toHaveLength(0);
    },
  );
});

class LocaleMoneyInput {
  @IsExactMoney({ min: '0', max: '10000000' })
  amount!: string;

  @IsCanonicalCurrencyCode()
  currency!: string;
}

// Feature 40 D4 anchor, rows FR-012, US-40.3 (BP-UX-LOCALE-RENDERING-001): server-supplied facet only; the UI
// half of the criterion is carried by the D3 Playwright/Vitest/Dart cases.
describe('BPA-UX-ACCESSIBILITY D4', () => {
  const errorsFor = async (input: Record<string, unknown>) =>
    (await validate(plainToInstance(LocaleMoneyInput, input))).map(
      (e) => e.property,
    );

  it('BP-UX-LOCALE-RENDERING-AC-001: Arabic mixed-direction identifiers and Ethiopic text render with reviewed fonts and correct formats', async () => {
    // The wire keeps the exact-money contract: a plain decimal string and an
    // ISO 4217 code, canonicalised before storage. Formatting for a locale is
    // the client's job, from these exact values.
    const dto = plainToInstance(LocaleMoneyInput, {
      amount: '1500.00',
      currency: ' etb ',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toEqual(
      Object.assign(new LocaleMoneyInput(), {
        amount: '1500.00',
        currency: 'ETB',
      }),
    );
    expect(typeof dto.amount).toBe('string');

    // Locale-formatted amounts never enter as money: grouping separators,
    // decimal commas, Arabic-Indic or Ethiopic numerals, currency symbols,
    // exponents, floats and sub-cent precision are all refused.
    for (const amount of [
      '1,500.00',
      '1.500,00',
      '1 500,00',
      '١٥٠٠',
      '۱۵۰۰',
      '፲፭፻',
      'KSh 1,500',
      '1500 ብር',
      '1e3',
      1500,
      '1500.005',
      '-5',
    ]) {
      expect({
        amount,
        errors: await errorsFor({ amount, currency: 'KES' }),
      }).toEqual({
        amount,
        errors: ['amount'],
      });
    }

    // Currency is a code, never a localized symbol or name.
    for (const currency of [
      'KSh',
      '$',
      'ብር',
      'ج.م',
      'ر.س',
      'Birr',
      'ＫＥＳ',
      'E£',
    ]) {
      expect({
        currency,
        errors: await errorsFor({ amount: '10.00', currency }),
      }).toEqual({
        currency,
        errors: ['currency'],
      });
    }

    // FIRST_SCHOOL_PORTAL_V1 is English only: Arabic and Amharic (Ethiopic)
    // stay inactive without a reviewed translation receipt in the profile.
    const v1 = 'FIRST_SCHOOL_PORTAL_V1';
    expect(localeActivation(v1, 'en')).toEqual({ active: true });
    expect(localeActivation(v1, 'ar')).toEqual({
      active: false,
      reason: 'not_in_profile',
    });
    expect(localeActivation(v1, 'am-ET')).toEqual({
      active: false,
      reason: 'not_in_profile',
    });
    expect(localeActivation('UNKNOWN_PROFILE', 'en')).toEqual({
      active: false,
      reason: 'unknown_profile',
    });

    // When a later profile enables Arabic, a Latin identifier inside RTL text
    // is isolated so it renders in its own direction and stays copyable.
    expect(directionOf('ar-EG')).toBe('rtl');
    expect(directionOf('am-ET')).toBe('ltr');
    expect(isolateIdentifier('INV-2026-0042')).toBe(
      '\u2068INV-2026-0042\u2069',
    );
  });
});
