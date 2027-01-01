/**
 * FR-002 (BP-GLOBAL-AC-002): the input-boundary contract of feature 19.
 *
 * - Every request body, query and path DTO is a class-validator class; the
 *   global ValidationPipe runs with `whitelist` and `forbidNonWhitelisted`,
 *   so an unknown field is refused before the handler and nothing partial is
 *   written.
 * - Every string is bounded (length, UUID, closed vocabulary or an anchored
 *   pattern without an unbounded quantifier); every array has a max size.
 * - Every read declares its completeness below. A paginated read takes a
 *   query DTO whose `limit` is an integer in 1..FINANCE_PAGE_LIMIT_MAX and
 *   answers `next_cursor` + `complete`; a single-record read returns one
 *   scoped record; a bounded read names its fixed bound. A read route not
 *   declared here fails the FR-002 spec (deny by default).
 */

export const FINANCE_PAGE_LIMIT_MAX = 100;
export const FINANCE_PAGE_LIMIT_DEFAULT = 25;

export type FinanceReadCompleteness =
  | { readonly kind: 'PAGINATED' }
  | { readonly kind: 'SINGLE' }
  | { readonly kind: 'BOUNDED'; readonly bound: string };

const PAGINATED: FinanceReadCompleteness = Object.freeze({ kind: 'PAGINATED' });
const SINGLE: FinanceReadCompleteness = Object.freeze({ kind: 'SINGLE' });

/** Keyed `GET <path>` with Nest `:param` syntax, relative to /api/v1. */
export const FINANCE_COLLECTION_READ_COMPLETENESS: Readonly<
  Record<string, FinanceReadCompleteness>
> = Object.freeze({
  'GET /finance/fee-items': PAGINATED,
  'GET /finance/fee-policy-drafts': PAGINATED,
  'GET /finance/fee-policy-drafts/:id': SINGLE,
  'GET /finance/fee-policy-drafts/:id/versions': PAGINATED,
  'GET /finance/fee-policy-versions/:id': SINGLE,
  'GET /finance/obligation-batches/:id': SINGLE,
  'GET /finance/obligation-batches/:id/items': PAGINATED,
  'GET /finance/settlements/:id': SINGLE,
  'GET /finance/settlements/:id/allocations': PAGINATED,
  'GET /finance/credits': PAGINATED,
  'GET /finance/waivers': PAGINATED,
  'GET /finance/reversals': PAGINATED,
  'GET /finance/disputes': PAGINATED,
  'GET /finance/refunds': PAGINATED,
  'GET /finance/due-policies/current': SINGLE,
  'GET /finance/due-policies/evaluations/:invoiceId': SINGLE,
  'GET /finance/ledger/obligations/:id/balance': SINGLE,
  'GET /finance/ledger/settlements/:id/receipt': SINGLE,
  'GET /finance/ledger/reconciliation': Object.freeze({
    kind: 'BOUNDED',
    bound:
      'one row per currency and state group, capped by LEDGER_RECONCILIATION_GROUP_CAP',
  }),
  'GET /finance/fee-choices/schools': PAGINATED,
  'GET /finance/fee-choices/academic-years': PAGINATED,
  'GET /finance/fee-choices/terms': PAGINATED,
  'GET /finance/fee-choices/grade-levels': PAGINATED,
  'GET /finance/fee-choices/fee-structures': PAGINATED,
  'GET /payments/intents': PAGINATED,
  'GET /payments/intents/:id': SINGLE,
});

export function financeReadCompleteness(
  path: string,
): FinanceReadCompleteness | null {
  return FINANCE_COLLECTION_READ_COMPLETENESS[`GET ${path}`] ?? null;
}

/** Validator names that bound a string on their own. */
export const FINANCE_BOUNDED_STRING_VALIDATORS: readonly string[] =
  Object.freeze([
    'maxLength',
    'isLength',
    'isUuid',
    'isIn',
    'isEnum',
    'isIso8601',
    'isDateString',
    'isISO4217CurrencyCode',
  ]);

/**
 * An anchored pattern with no unbounded quantifier (`*`, `+`, `{n,}`) bounds
 * the length of every string it accepts.
 */
export function isBoundedPattern(pattern: unknown): boolean {
  const source =
    pattern instanceof RegExp
      ? pattern.source
      : typeof pattern === 'string'
        ? pattern
        : null;
  if (source === null) return false;
  if (!source.startsWith('^') || !source.endsWith('$')) return false;
  const withoutEscapes = source.replace(/\\./g, '');
  return !/[*+]|\{\d+,\}/.test(withoutEscapes);
}
