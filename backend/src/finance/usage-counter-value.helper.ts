export function usageCounterBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') {
    if (value >= 0n) return value;
  } else if (typeof value === 'number') {
    if (Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  } else if (typeof value === 'string' && /^\d+$/.test(value)) {
    return BigInt(value);
  }
  throw new RangeError('Usage counter is not a non-negative exact integer');
}

export function usageCounterNumber(value: unknown): number {
  const exact = usageCounterBigInt(value);
  if (exact > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('Usage counter exceeds the safe response range');
  }
  return Number(exact); // justified: non-negative counter proven within Number.MAX_SAFE_INTEGER, never money.
}
