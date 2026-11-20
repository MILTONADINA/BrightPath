/**
 * FR-018 (BP-GLOBAL-AC-013): the per-row global-acceptance applicability of the seven
 * feature-89 rows, transcribed from features/feature-89-tertiary-timetable.md
 * ("Global acceptance applicability"). A PENDING cell is an open owner/reviewer
 * disposition (LB-06): it blocks activation of its row and is never read as satisfied.
 * Unknown rows fail closed. Changing a cell requires the LB-06 review record.
 */
export type TimetableAcceptanceCell = `BP_GLOBAL_AC_${string}`;
export type TimetableApplicability = 'APPLIES' | 'PENDING';

const cell = (n: number): TimetableAcceptanceCell =>
  `BP_GLOBAL_AC_${String(n).padStart(3, '0')}`;

export const TIMETABLE_GLOBAL_CRITERIA: readonly TimetableAcceptanceCell[] =
  Object.freeze(Array.from({ length: 13 }, (_, i) => cell(i + 1)));

function row(
  recordKind: 'ATOMIC_REQUIREMENT' | 'CONTROL_PREREQUISITE',
  profile: 'PILOT_TEMPLATE_UNAPPROVED' | 'FULL_SCOPE_PROPOSAL_UNAPPROVED',
  pending: readonly number[],
) {
  const cells = {} as Record<TimetableAcceptanceCell, TimetableApplicability>;
  TIMETABLE_GLOBAL_CRITERIA.forEach((criterion, index) => {
    cells[criterion] = pending.includes(index + 1) ? 'PENDING' : 'APPLIES';
  });
  return Object.freeze({ recordKind, profile, cells: Object.freeze(cells) });
}

const ONE_TO_TWELVE = Array.from({ length: 12 }, (_, i) => i + 1);

export const TIMETABLE_APPLICABILITY = Object.freeze({
  'BP-BLUEPRINT-0514-001': row(
    'CONTROL_PREREQUISITE',
    'FULL_SCOPE_PROPOSAL_UNAPPROVED',
    ONE_TO_TWELVE,
  ),
  'BP-BLUEPRINT-0515-001': row(
    'ATOMIC_REQUIREMENT',
    'FULL_SCOPE_PROPOSAL_UNAPPROVED',
    ONE_TO_TWELVE,
  ),
  'BP-BLUEPRINT-0516-001': row(
    'CONTROL_PREREQUISITE',
    'FULL_SCOPE_PROPOSAL_UNAPPROVED',
    ONE_TO_TWELVE,
  ),
  'BP-TIMETABLE-DRAFT-001': row(
    'ATOMIC_REQUIREMENT',
    'PILOT_TEMPLATE_UNAPPROVED',
    [5],
  ),
  'BP-TIMETABLE-PUBLISH-001': row(
    'ATOMIC_REQUIREMENT',
    'PILOT_TEMPLATE_UNAPPROVED',
    [5],
  ),
  'BP-TIMETABLE-VIEW-001': row(
    'ATOMIC_REQUIREMENT',
    'PILOT_TEMPLATE_UNAPPROVED',
    [5],
  ),
  'BP-TIMETABLE-WITHDRAW-001': row(
    'ATOMIC_REQUIREMENT',
    'PILOT_TEMPLATE_UNAPPROVED',
    [5],
  ),
} as const);

type TimetableRowId = keyof typeof TIMETABLE_APPLICABILITY;

/** The PENDING criteria of a known row, or null for an unknown row. */
export function timetablePendingCriteria(
  requirementId: string,
): TimetableAcceptanceCell[] | null {
  const entry = TIMETABLE_APPLICABILITY[requirementId as TimetableRowId];
  if (!entry) return null;
  return TIMETABLE_GLOBAL_CRITERIA.filter((c) => entry.cells[c] === 'PENDING');
}

/** A row is activatable only when it is known and no cell is PENDING. */
export function timetableRowActivatable(requirementId: string): boolean {
  return timetablePendingCriteria(requirementId)?.length === 0;
}
