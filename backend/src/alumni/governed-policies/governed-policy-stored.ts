/**
 * The stored shape of a governed policy receipt (feature 14 FR-008): every
 * value is a typed column, so a receipt holds no JSON. `receiptValues` puts the
 * values of one receipt back under the names the policy code and answers use.
 */
import type { Prisma } from '@prisma/client';
import type { Receipt } from './governed-policy-helper';

type Kind = 'text' | 'number' | 'instant' | 'amount';

/** Value name, typed column and how the column holds it. */
const FIELDS = [
  ['amountMinor', 'amount_minor', 'amount'],
  ['audience', 'audience', 'text'],
  ['budgetReference', 'budget_reference', 'text'],
  ['channel', 'channel', 'text'],
  ['currency', 'currency', 'text'],
  ['effectiveFrom', 'effective_from', 'instant'],
  ['effectiveUntil', 'effective_until', 'instant'],
  ['endMinute', 'end_minute', 'number'],
  ['eventId', 'event_id', 'text'],
  ['expiresAt', 'expires_at', 'instant'],
  ['minCohort', 'min_cohort', 'number'],
  ['mode', 'mode', 'text'],
  ['participantId', 'participant_id', 'text'],
  ['proposalId', 'proposal_id', 'text'],
  ['purpose', 'purpose', 'text'],
  ['requestId', 'request_id', 'text'],
  ['startMinute', 'start_minute', 'number'],
  ['timezone', 'timezone', 'text'],
] as const satisfies readonly (readonly [string, keyof Receipt, Kind])[];

type Column = (typeof FIELDS)[number][1];
type Stored = string | number | bigint | Date | null;

export const POLICY_VALUE_NAMES: readonly string[] = FIELDS.map(([n]) => n);

function toColumn(kind: Kind, value: unknown): Stored {
  if (kind === 'number') return typeof value === 'number' ? value : null;
  if (typeof value !== 'string') return null;
  if (kind === 'instant') return new Date(value);
  return kind === 'amount' ? BigInt(value) : value;
}

/** The columns one receipt writes from its values; null for an unknown value. */
export function storedReceiptColumns(
  values: Prisma.InputJsonObject,
): Partial<Record<Column, never>> | null {
  if (Object.keys(values).some((name) => !POLICY_VALUE_NAMES.includes(name)))
    return null;
  return Object.fromEntries(
    FIELDS.map(([name, column, kind]) => [
      column,
      toColumn(kind, values[name]),
    ]),
  ) as Partial<Record<Column, never>>;
}

/** An absent end is a value of its own for these operations: "no end". */
const OPEN_ENDS: ReadonlyArray<readonly [string, RegExp]> = [
  ['effectiveUntil', /^(QUIET|DIRECTORY)_/],
  ['expiresAt', /^COST_(REQUEST|APPROVE)$/],
];

/** The values of a stored receipt, as the policy code and answers name them. */
export function receiptValues(
  row: Partial<Pick<Receipt, Column | 'operation'>>,
): Prisma.JsonObject {
  const values: Record<string, Prisma.JsonValue> = {};
  for (const [name, column, kind] of FIELDS) {
    const held = row[column];
    if (held === null || held === undefined) continue;
    values[name] =
      held instanceof Date
        ? held.toISOString()
        : kind === 'number'
          ? Number(held)
          : String(held);
  }
  for (const [name, operations] of OPEN_ENDS)
    if (operations.test(row.operation ?? '')) values[name] ??= null;
  return values;
}
