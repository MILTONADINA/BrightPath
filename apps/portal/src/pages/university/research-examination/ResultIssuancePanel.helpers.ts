const AWARD_TEXT: Record<string, string> = {
  rule_not_configured:
    'No award was granted: the graduation rule for this programme is not configured. The award stays pending.',
  rule_does_not_consume: 'No award was granted: the graduation rule does not use the research result.',
  prerequisites_incomplete: 'No award was granted: other graduation prerequisites are still incomplete.',
  consumed_and_prerequisites_complete:
    'The graduation rule uses this result and its prerequisites are complete. The award itself is decided by graduation, not here.',
};

export function awardProjectionText(value: string): string {
  return AWARD_TEXT[value] ?? 'No award was granted by this result.';
}
