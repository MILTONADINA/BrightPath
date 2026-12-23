/** How the configured marking screen names a learner: the roster row and the committed record use the same words. */
export function learnerLabelFor(learnerId: string, rosterIndex: number): string {
  const short = learnerId.slice(0, 8);
  return rosterIndex < 0 ? `Learner (${short})` : `Learner ${rosterIndex + 1} (${short})`;
}
