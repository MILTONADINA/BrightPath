import {
  APPEAL_EVIDENCE_MAX_REFS,
  APPEAL_EVIDENCE_REF_MAX,
  APPEAL_GROUNDS_MAX,
} from '@/lib/api/academic-publication/grade-appeals';

export function validateAppeal(grounds: string, refs: string[]) {
  const errors: { grounds?: string; evidence?: string } = {};
  if (!grounds.trim()) errors.grounds = 'State the grounds of the appeal';
  else if (grounds.length > APPEAL_GROUNDS_MAX) errors.grounds = `At most ${APPEAL_GROUNDS_MAX} characters`;
  if (refs.length > APPEAL_EVIDENCE_MAX_REFS)
    errors.evidence = `At most ${APPEAL_EVIDENCE_MAX_REFS} evidence references`;
  else if (refs.some((r) => r.length > APPEAL_EVIDENCE_REF_MAX))
    errors.evidence = `Each reference is at most ${APPEAL_EVIDENCE_REF_MAX} characters`;
  return errors;
}
