/**
 * SL-ENGAGE cell suppression (LB-08-SUPPRESSION), the rule of
 * alumni-outcomes/alumni-outcome-suppression.helper.ts applied to marks: a state
 * resting on fewer DISTINCT learners than the floor publishes no count, and
 * then one further state (the smallest publishable one) and the total are
 * withheld too, so nothing published can be subtracted to recover it. A
 * withheld state is not named: it reads the same as an unrecorded one.
 */
export interface StateCell {
  state: string;
  marks: number;
  learners: number;
}

export function suppressStates(cells: readonly StateCell[], floor: number) {
  const open = cells.filter((cell) => cell.learners >= floor);
  const statesWithheld = open.length < cells.length;
  if (statesWithheld) {
    open.sort((a, b) => a.marks - b.marks || (a.state < b.state ? -1 : 1));
    open.shift();
  }
  const byState = Object.fromEntries(
    open.map((cell) => [cell.state, cell.marks]),
  );
  return {
    by_state: byState,
    states_withheld: statesWithheld,
    ...(statesWithheld
      ? {}
      : {
          recorded_marks: cells.reduce((total, cell) => total + cell.marks, 0),
        }),
  };
}
