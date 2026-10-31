import type { CustodyEventKind } from '../common/graph-transport-policy-helper';

const CUSTODY_EVENT_KINDS: readonly string[] = [
  'boarded',
  'alighted',
  'uncertain',
  'uncertain_resolved',
] satisfies CustodyEventKind[];

/** Narrow a stored kind; the table's CHECK constraint admits only these. */
export function isCustodyEventKind(value: string): value is CustodyEventKind {
  return CUSTODY_EVENT_KINDS.includes(value);
}

/** Parse a stored kind; an unknown value is corrupt data, never guessed. */
export function custodyEventKind(value: string): CustodyEventKind {
  if (isCustodyEventKind(value)) return value;
  throw new Error('Stored custody event kind is not recognised');
}
