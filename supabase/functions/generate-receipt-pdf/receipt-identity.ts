export interface ReceiptStudent {
  first_name?: string | null;
  last_name?: string | null;
  admission_number?: string | null;
  profile_id?: string | null;
  organization_id?: string | null;
}

export function directPaymentStudent(
  relation: ReceiptStudent | ReceiptStudent[] | null | undefined,
): ReceiptStudent | null {
  return (Array.isArray(relation) ? relation[0] : relation) ?? null;
}

/** payments.payment_date is @db.Date; preserve that calendar date verbatim. */
export function canonicalPaymentDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const date = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === date
    ? date
    : "";
}
