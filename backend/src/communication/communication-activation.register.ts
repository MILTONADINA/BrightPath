/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-013): the global-acceptance cells of every
 * feature-09 row, transcribed from features/feature-09-communication-moderation.md
 * ("Global acceptance applicability", generated from the product requirement register).
 * A PENDING cell is an open owner/reviewer disposition: it blocks activation of its row
 * and is never read as satisfied. Changing a cell requires the LB-06 review record.
 *
 * Applicability differs per row and is honoured per row:
 * - the six atomic pilot rows have AC-005 (offline/degraded) and AC-006 (school
 *   timezone, exact money for channel cost) PENDING, every other cell APPLIES;
 * - the fifteen other rows have AC-001..012 PENDING and AC-013 APPLIES.
 */
export const GLOBAL_ACCEPTANCE_CELLS = Array.from(
  { length: 13 },
  (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
) as readonly string[];

export type GlobalAcceptanceStatus = 'APPLIES' | 'PENDING';

const range = (from: number, to: number): string[] =>
  GLOBAL_ACCEPTANCE_CELLS.slice(from - 1, to);

const AC_005_006: readonly string[] = ['BP_GLOBAL_AC_005', 'BP_GLOBAL_AC_006'];
const AC_001_012: readonly string[] = range(1, 12);

/** ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED rows. */
export const COMMUNICATION_PILOT_ROWS = [
  'BP-COMMS-BLOCK-001',
  'BP-COMMS-EMERGENCY-001',
  'BP-COMMS-PREFERENCE-001',
  'BP-COMMS-PROVIDER-CHANNEL-001',
  'BP-COMMS-READ-ACK-001',
  'BP-COMMS-REPORT-001',
] as const;

/** CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED rows. */
const CONTROL_ROWS = [
  'BP-COMMS-EMAIL-DISCLOSURE-001',
  'BP-COMMS-LOCALIZATION-001',
  'BP-COMMS-MESSAGE-LIFECYCLE-001',
  'BP-COMMS-SMS-DISCLOSURE-001',
  'BP-COMMS-TELEMETRY-BOUNDARY-001',
  'BP-COMMS-VERIFICATION-001',
  'BP-COMMS-VOICE-CONTACT-001',
  'BP-COMMS-WHATSAPP-CUSTODY-001',
] as const;

/** ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED rows. */
const FULL_SCOPE_ROWS = [
  'BP-COMMS-EVIDENCE-PRESERVE-001',
  'BP-COMMS-MODERATE-001',
  'BP-COMMS-MODERATION-APPEAL-001',
  'BP-COMMS-MODERATION-RESTORE-001',
  'BP-COMMS-MODERATION-RESTRICT-001',
  'BP-COMMS-MODERATION-TRIAGE-001',
  'BP-COMMS-RECIPIENT-LINK-001',
] as const;

export const COMMUNICATION_PENDING_CELLS: Readonly<
  Record<string, readonly string[]>
> = Object.freeze({
  ...Object.fromEntries(
    COMMUNICATION_PILOT_ROWS.map((row) => [row, AC_005_006]),
  ),
  ...Object.fromEntries(CONTROL_ROWS.map((row) => [row, AC_001_012])),
  ...Object.fromEntries(FULL_SCOPE_ROWS.map((row) => [row, AC_001_012])),
});

/** All 13 cells of a known row, each explicit (never an omitted wildcard). */
export function communicationRowCells(
  requirementId: string,
): Readonly<Record<string, GlobalAcceptanceStatus>> | null {
  const pending = COMMUNICATION_PENDING_CELLS[requirementId];
  if (!pending) return null;
  return Object.fromEntries(
    GLOBAL_ACCEPTANCE_CELLS.map((cell) => [
      cell,
      pending.includes(cell) ? 'PENDING' : 'APPLIES',
    ]),
  );
}

/**
 * A row may be activated only when it is a known feature-09 row and none of its cells
 * is still PENDING. Unknown rows fail closed.
 */
export function communicationRowActivatable(requirementId: string): boolean {
  const pending = COMMUNICATION_PENDING_CELLS[requirementId];
  return Array.isArray(pending) && pending.length === 0;
}
