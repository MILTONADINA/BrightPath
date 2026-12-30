import {
  ACADEMIC_DECIMAL_PATTERN,
  ACADEMIC_REASON_MAX,
} from '@/lib/api/academic-publication/grade-publication';

export function validateCorrection(value: string, reason: string, maxValue: string | null) {
  const errors: { value?: string; reason?: string } = {};
  const v = value.trim();
  if (!v) errors.value = 'Enter the corrected value';
  else if (!ACADEMIC_DECIMAL_PATTERN.test(v)) errors.value = 'Use a plain decimal, e.g. 47 or 47.5';
  else if (maxValue !== null && Number(v) > Number(maxValue))
    errors.value = `The value cannot exceed ${maxValue}`;
  if (!reason.trim()) errors.reason = 'A reason is required for every correction';
  else if (reason.length > ACADEMIC_REASON_MAX)
    errors.reason = `At most ${ACADEMIC_REASON_MAX} characters`;
  return errors;
}
