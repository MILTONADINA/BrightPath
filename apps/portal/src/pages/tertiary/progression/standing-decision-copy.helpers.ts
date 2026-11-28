export const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

const KIND_SENTENCE: Record<string, string> = {
  STANDING: 'A decision about your academic standing has been recorded',
  PROBATION:
    'You have been placed on academic probation. You will be offered support during the review period',
  DISCONTINUATION: 'A decision to discontinue your studies on this programme has been recorded',
};

export function standingNoticeLines(
  kind: string,
  outcome: string,
  reason: string,
  appealDays: number | null,
): string[] {
  const lines = [`${KIND_SENTENCE[kind] ?? 'A progression decision has been recorded'} (outcome: ${outcome}).`];
  if (reason) lines.push(`Reason: ${reason}`);
  lines.push(
    appealDays !== null
      ? `You may appeal within ${days(appealDays)} of this notice.`
      : 'You may appeal within the appeal window set by the school rule.',
  );
  return lines;
}
