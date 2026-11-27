/**
 * Independent boundary oracle (FR-011, SC-001). It recomputes a rate-based
 * line with BigInt integer arithmetic and no Prisma.Decimal, so a defect in the
 * Decimal path cannot also appear here. It must never import the calculator.
 */
export type OracleRounding = 'HALF_EVEN' | 'HALF_UP';

interface ScaledInteger {
  value: bigint;
  scale: number;
}

function parseScaled(text: string): ScaledInteger {
  const negative = text.startsWith('-');
  const unsigned = negative ? text.slice(1) : text;
  const [whole, fraction = ''] = unsigned.split('.');
  const value = BigInt(`${whole}${fraction}`);
  return { value: negative ? -value : value, scale: fraction.length };
}

function divideRounded(
  numerator: bigint,
  denominator: bigint,
  mode: OracleRounding,
): bigint {
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const quotient = n / d;
  const remainder = n % d;
  const twice = remainder * 2n;
  let rounded = quotient;
  if (twice > d) {
    rounded = quotient + 1n;
  } else if (twice === d) {
    const roundUp = mode === 'HALF_UP' || quotient % 2n === 1n;
    rounded = roundUp ? quotient + 1n : quotient;
  }
  return negative ? -rounded : rounded;
}

/**
 * Recompute gross * rate at `minorUnits` decimal places and return the exact
 * decimal string with that many fraction digits.
 */
export function oracleRateLine(
  grossText: string,
  rateText: string,
  minorUnits: number,
  mode: OracleRounding,
): string {
  const gross = parseScaled(grossText);
  const rate = parseScaled(rateText);
  const scale = gross.scale + rate.scale;
  const product = gross.value * rate.value;
  let minor: bigint;
  if (scale >= minorUnits) {
    minor = divideRounded(product, 10n ** BigInt(scale - minorUnits), mode);
  } else {
    minor = product * 10n ** BigInt(minorUnits - scale);
  }
  return formatMinor(minor, minorUnits);
}

export function formatMinor(minor: bigint, minorUnits: number): string {
  const negative = minor < 0n;
  const digits = (negative ? -minor : minor)
    .toString()
    .padStart(minorUnits + 1, '0');
  const whole = digits.slice(0, digits.length - minorUnits);
  const fraction = digits.slice(digits.length - minorUnits);
  const body = minorUnits > 0 ? `${whole}.${fraction}` : whole;
  return negative ? `-${body}` : body;
}
