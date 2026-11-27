/**
 * BP-LEARNER-ONBOARD-001 screen model: the route, its operation and the
 * details a check needs before it is sent (the backend validates again).
 */
import type { LearnerOnboardDetails } from './useLearnerOnboard';

export const LEARNER_ONBOARD_PATH = '/students/onboard';
export const LEARNER_ONBOARD_OPERATION = 'BP-LEARNER-ONBOARD-001';

/** Today's calendar date on this device, as the date input expects it (YYYY-MM-DD). */
function deviceToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const emptyDetails = (): LearnerOnboardDetails => ({
  learner_number: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  date_of_birth: '',
  gender: 'prefer_not_to_say',
  cohort_version_id: '',
  effective_from: deviceToday(),
});

export function learnerOnboardDetailsComplete(details: LearnerOnboardDetails): boolean {
  return (
    details.learner_number.trim() !== '' &&
    (details.first_name.trim() !== '' || details.last_name.trim() !== '') &&
    details.date_of_birth !== '' &&
    details.cohort_version_id !== '' &&
    details.effective_from !== ''
  );
}
