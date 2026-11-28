import { ACADEMIC_REASON_MAX } from '@/lib/api/academic-publication/grade-publication';

export function validateWithdrawal(reason: string, notice: string) {
  const errors: { reason?: string; notice?: string } = {};
  if (!reason.trim()) errors.reason = 'A reason is required to withdraw a grade';
  else if (reason.length > ACADEMIC_REASON_MAX) errors.reason = `At most ${ACADEMIC_REASON_MAX} characters`;
  if (!notice.trim()) errors.notice = 'A withdrawal notice is required';
  else if (notice.length > ACADEMIC_REASON_MAX) errors.notice = `At most ${ACADEMIC_REASON_MAX} characters`;
  return errors;
}
