/** The words of the fixed rule values, shared by the form and the list. */
export const COUNTED = [
  ['present', 'Present'],
  ['late', 'Late'],
  ['half_day', 'Half day'],
] as const;

export const EXCUSED = [
  ['ATTENDED', 'Counts as attended'],
  ['ABSENT', 'Counts as missed'],
  ['LEFT_OUT', 'Left out of the total'],
] as const;
