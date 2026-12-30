/**
 * PAYER-TEXT-7: the learner a "Record a payment" link carries as navigation
 * state, never in the address. The server re-checks that the learner is in the
 * actor's school; anything that is not an identifier is ignored.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function carriedLearnerOf(state: unknown): string {
  const studentId = (state as { studentId?: unknown } | null | undefined)?.studentId;
  return typeof studentId === 'string' && UUID.test(studentId) ? studentId : '';
}
