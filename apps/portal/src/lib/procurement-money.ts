const CURRENCY_PREFIX: Record<string, string> = {
  ETB: 'Br',
  GHS: 'GH₵',
  KES: 'KSh',
  NGN: '₦',
  RWF: 'RF',
  TZS: 'TSh',
  UGX: 'USh',
  USD: '$',
  XAF: 'FCFA',
  XOF: 'CFA',
  ZAR: 'R',
  ZMW: 'ZK',
};

/** Format exact decimal text without ever crossing an IEEE-754 number. */
export function formatProcurementMoney(
  amount: string | null | undefined,
  currency: string | null | undefined,
): string {
  if (!currency || !/^[A-Z]{3}$/.test(currency)) return 'Currency unavailable';
  if (typeof amount !== 'string') return 'Amount unavailable';
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) return 'Amount unavailable';
  const grouped = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = match[3] && !/^0+$/.test(match[3]) ? `.${match[3]}` : '';
  return `${CURRENCY_PREFIX[currency] ?? currency} ${match[1]}${grouped}${fraction}`;
}

export function formatProcurementBuckets(
  buckets: Array<{ currency: string; amount: string }> | undefined,
): string {
  if (!buckets?.length) return 'No measured orders';
  return buckets
    .map(({ amount, currency }) => formatProcurementMoney(amount, currency))
    .join(' + ');
}
