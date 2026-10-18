import { BadRequestException } from '@nestjs/common';

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'JPY',
  'KMF',
  'KRW',
  'MGA',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
]);

const THREE_DECIMAL_CURRENCIES = new Set(['BHD', 'JOD', 'KWD', 'OMR', 'TND']);

export function currencyFractionDigits(currency: string): 0 | 2 | 3 {
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new BadRequestException('currency must be a 3-letter ISO 4217 code');
  }
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3;
  return 2;
}

function formatMinorUnits(value: bigint, fractionDigits: number): string {
  if (fractionDigits === 0) return value.toString();
  const scale = 10n ** BigInt(fractionDigits);
  const whole = value / scale;
  const fraction = (value % scale).toString().padStart(fractionDigits, '0');
  return `${whole}.${fraction}`;
}

/**
 * Split one exact major-unit amount without ever crossing a binary float.
 * Every installment is representable in the currency's ISO minor unit and the
 * returned spellings reconcile exactly to the requested total.
 */
export function splitPlanInstallments(
  totalAmount: string,
  currency: string,
  installmentsCount: number,
): string[] {
  if (!Number.isInteger(installmentsCount) || installmentsCount < 1) {
    throw new BadRequestException(
      'installmentsCount must be a positive integer',
    );
  }
  const digits = currencyFractionDigits(currency);
  if (digits === 3) {
    throw new BadRequestException(
      `${currency.toUpperCase()} payment plans are unavailable until installment storage supports 3 decimal places`,
    );
  }
  if (typeof totalAmount !== 'string') {
    throw new BadRequestException(
      'totalAmount must be an exact decimal string',
    );
  }
  const match = /^(\d+)(?:\.(\d+))?$/.exec(totalAmount.trim());
  const rawFraction = match?.[2] ?? '';
  const invalidFraction =
    !match ||
    (digits === 0
      ? rawFraction.length > 2 || /[1-9]/.test(rawFraction)
      : rawFraction.length > digits);
  if (invalidFraction) {
    throw new BadRequestException(
      `${currency.toUpperCase()} amounts support exactly ${digits} fractional digits`,
    );
  }
  const fraction = (match[2] ?? '').padEnd(digits, '0');
  const units = BigInt(`${match[1]}${fraction}`);
  const count = BigInt(installmentsCount);
  if (units < count) {
    throw new BadRequestException(
      'totalAmount must contain at least one currency minor unit per installment',
    );
  }
  const base = units / count;
  const remainder = units % count;
  return Array.from({ length: installmentsCount }, (_unused, index) =>
    formatMinorUnits(
      base + (BigInt(installmentsCount - index) <= remainder ? 1n : 0n),
      digits,
    ),
  );
}
