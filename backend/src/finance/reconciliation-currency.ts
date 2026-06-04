/**
 * Prisma `where` fragment that matches invoices in the SAME currency as a
 * payment — so a KES payment is never settled against a USD invoice (and vice
 * versa). A null invoice currency is treated as the 'USD' default, mirroring
 * the exact-match currency check in the reconciliation engine.
 */
export function sameCurrencyWhere(currency: string | null | undefined) {
  const cur = currency ?? 'USD';
  return cur === 'USD'
    ? { OR: [{ currency: 'USD' }, { currency: null }] }
    : { currency: cur };
}
