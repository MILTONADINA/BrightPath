import { createHash } from 'crypto';

/**
 * Canonical, JSON-stable form of a value: object keys sorted recursively,
 * `undefined` dropped, and any value with a toJSON (Date, Prisma.Decimal)
 * reduced to its serialised form. Two equal values always canonicalise alike.
 */
function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (typeof (value as { toJSON?: unknown }).toJSON === 'function') {
    return canonicalize((value as { toJSON(): unknown }).toJSON());
  }
  if (Array.isArray(value)) return value.map(canonicalize);
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    const child = (value as Record<string, unknown>)[key];
    if (child !== undefined) out[key] = canonicalize(child);
  }
  return out;
}

/**
 * Content digest of every field a statement returns (BP-STATEMENT-VIEW-001).
 * Each row is hashed whole, so a change to any displayed field (due date,
 * terms, payment reference, method, nested invoice refs) yields a new version.
 * Rows are sorted by their canonical text, so the digest does not depend on
 * the order the database returned them in.
 */
export function statementSourceVersion(
  invoices: readonly unknown[],
  payments: readonly unknown[],
): string {
  const canonicalRows = (rows: readonly unknown[]) =>
    rows.map((row) => JSON.stringify(canonicalize(row))).sort();
  const canonical = {
    invoices: canonicalRows(invoices),
    payments: canonicalRows(payments),
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

export interface StatementCohortIdentity {
  tenantId: string | null;
  studentId: string;
  authorization: { scope: 'school' | 'tenant'; organizationIds: string[] };
  invoiceIds: readonly string[];
  paymentIds: readonly string[];
}

/**
 * Identity of one as-of statement cohort (FR-033): who it is for, under which
 * authorization it was cut and exactly which obligation and settlement rows it
 * contains. Ids are sorted so the database return order never changes it.
 * Two reads with equal cohortId saw the same membership; `sourceVersion`
 * additionally proves they saw the same row content.
 */
export function statementCohortId(identity: StatementCohortIdentity): string {
  const canonical = canonicalize({
    tenantId: identity.tenantId,
    studentId: identity.studentId,
    authorization: {
      scope: identity.authorization.scope,
      organizationIds: [...identity.authorization.organizationIds].sort(),
    },
    invoiceIds: [...identity.invoiceIds].sort(),
    paymentIds: [...identity.paymentIds].sort(),
  });
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}
