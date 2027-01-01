/** What a refused correction says, and what the person can do about it. */
import { isIndeterminate, readAttendanceRefusal } from '@/lib/api/attendance-refusal';

const ADVICE: readonly [RegExp, string][] = [
  [/WINDOW_CLOSED/, 'The published correction window is over. Only a new published attendance policy changes the window.'],
  [/POLICY_NOT_CONFIGURED/, 'Ask the person who keeps the attendance policy to publish one with a correction window.'],
  [/RECORD_STATUS/, 'A draft is still edited by its marker. An approved register must first be reopened with a reason.'],
  [/CORRECTION_CONFLICT/, 'Read the register again and review the mark before you send another correction.'],
  [/INTENT_CONFLICT/, 'Change the correction, or leave it: this one was already sent.'],
  [/NOT_GRANTED/, 'Ask your school administrator for the attendance correction grant for this class.'],
  [/STEP_UP/, 'Verify with your second factor, then send again. Nothing was changed.'],
];

export function refusalText(error: unknown): string {
  if (isIndeterminate(error)) {
    return 'No answer came back. Send again: the same correction is never recorded twice.';
  }
  const refusal = readAttendanceRefusal(error);
  if (!refusal) return 'Could not do this. Try again.';
  const advice = ADVICE.find(([code]) => code.test(refusal.code))?.[1];
  return advice ? `${refusal.message} ${advice}` : refusal.message;
}
