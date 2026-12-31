import { PayloadTooLargeException } from '@nestjs/common';

/** Ending rows one employment view reads; past it the view is refused. */
export const ENDINGS_MAX = 1000;

export const ENDING_SELECT = {
  assignment_id: true,
  effective_at: true,
  actor_id: true,
  created_at: true,
} as const;

interface EndingRow {
  assignment_id: string;
  effective_at: Date;
  actor_id: string;
  created_at: Date;
}

/**
 * Each assignment with its earliest ending, which is the end in force. The read
 * is never cut short: a missing ending would show a revoked assignment as
 * open-ended.
 */
export function withEndings<A extends { id: string }>(
  assignments: readonly A[],
  endings: readonly EndingRow[],
) {
  if (endings.length > ENDINGS_MAX)
    throw new PayloadTooLargeException(
      'This employment has too many assignment decisions to show at once',
    );
  const earliest = new Map<string, EndingRow>();
  for (const row of endings)
    if (!earliest.has(row.assignment_id)) earliest.set(row.assignment_id, row);
  return assignments.map((assignment) => {
    const end = earliest.get(assignment.id);
    if (!end) return assignment;
    return {
      ...assignment,
      ending: {
        effective_at: end.effective_at,
        recorded_by: end.actor_id,
        recorded_at: end.created_at,
      },
    };
  });
}
