// Host-only proof helper: reads and writes journal rows past the ledger, through
// the same typed-column mapping the PostgreSQL binding uses. Callers must load
// TypeScript (`node --import tsx`) before importing this file.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  JOURNAL_COLUMNS,
  journalEntry,
  journalValues,
} = require('./platform-payment-journal-row.ts');

const OWNER =
  'j.tenant_id=$1::uuid AND j.school_id=$2::uuid AND j.payment_id=$3::uuid';
const ownerValues = (scope) => [
  scope.tenantId,
  scope.schoolId,
  scope.paymentId,
];

export async function readEntries(db, scope) {
  const result = await db.query(
    `SELECT j.*, q.invoice_id, q.quote_id, q.country, q.currency,
       q.amount_minor::text AS amount_minor
     FROM public.platform_payment_journal j
     JOIN public.platform_payment_quotes q ON q.payment_id=j.payment_id
       AND q.tenant_id=j.tenant_id AND q.school_id=j.school_id
     WHERE ${OWNER} ORDER BY j.sequence`,
    ownerValues(scope),
  );
  return result.rows.map(journalEntry);
}

/** One row at the next free sequence, with no ledger rule applied to it. */
export function appendEntry(db, scope, provider, merchant, entry) {
  return db.query(
    `INSERT INTO public.platform_payment_journal
       (tenant_id,school_id,payment_id,provider,merchant,${JOURNAL_COLUMNS.join()},sequence)
     SELECT $1::uuid,$2::uuid,$3::uuid,$4,$5,${JOURNAL_COLUMNS.map((name, i) => `$${i + 6}::${name === 'occurred_at' ? 'timestamptz' : 'text'}`).join()},
       (SELECT COALESCE(max(sequence),0)+1 FROM public.platform_payment_journal j WHERE ${OWNER})`,
    [...ownerValues(scope), provider, merchant, ...journalValues(entry)],
  );
}
