import { type ResearchReviewState } from '@/lib/api/university/research-examination';

const PENDING_TEXT: Record<NonNullable<ResearchReviewState['reason']>, string> = {
  receipt_missing: "Waiting for the examiner's confirmation",
  viva_missing: 'Waiting for the required viva to be recorded',
  rule_not_configured: 'Pending: the programme examiner rule is not configured',
};

/** A missing receipt or viva stays pending; only state 'completed' is ever shown as complete. */
export function reviewStateLabel(state: ResearchReviewState): { tone: 'complete' | 'pending' | 'not_configured'; label: string } {
  if (state.state === 'completed') return { tone: 'complete', label: 'Review completed' };
  if (state.reason === 'rule_not_configured') return { tone: 'not_configured', label: PENDING_TEXT.rule_not_configured };
  return { tone: 'pending', label: state.reason ? PENDING_TEXT[state.reason] : 'Review pending' };
}
