export const SECURITY_MANUAL_PROCEDURE_COPY = {
  title: 'Follow the manual procedure',
  manualProcedure:
    "The app cannot confirm this. Follow your school's manual procedure.",
  notAnEmergencyControl:
    "BrightPath records what staff did. It does not open doors, control access, run an evacuation or replace your school's physical entry, evacuation and emergency procedures.",
} as const;

const COMPLETION_CLAIM =
  /\ball[\s-]+clear\b|\b(?:evacuation|headcount|head count|roll call|lockdown|access control|patrol|round)s?\s+(?:is\s+|are\s+|was\s+)?(?:complete|completed|done|finished|secured?)\b|\beveryone\s+(?:is\s+)?(?:accounted|safe|out)\b|\bsite\s+(?:is\s+)?safe\b|\b(?:visitor\s+)?cleared\b/i;

/** Copy gate: true when text claims physical completion or safety. */
export function containsSecurityCompletionClaim(text: string): boolean {
  return COMPLETION_CLAIM.test(text);
}
