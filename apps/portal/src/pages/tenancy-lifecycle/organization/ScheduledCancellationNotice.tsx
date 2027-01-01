import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { formatInstant } from '../platform/platform-lifecycle-shared';

export interface ScheduledCancellation {
  policy_version: number;
  effective_at: string;
  notice_ends_at: string;
  appeal_ends_at: string;
  reactivation_eligible_until: string;
  retained_paths?: string[];
  billing_stop_state: string;
}

/** FR-018c AC1: what was scheduled, which terms apply and what stays readable. */
export default function ScheduledCancellationNotice({ value }: { value: ScheduledCancellation }) {
  const listed = (value.retained_paths ?? []).filter((path) => path !== 'export');
  return (
    <Alert severity="success" role="status">
      <Typography>
        Cancellation recorded under policy version {value.policy_version}. Service ends{' '}
        {formatInstant(value.effective_at)}.
      </Typography>
      <Typography>
        Notice ends {formatInstant(value.notice_ends_at)} and appeals close{' '}
        {formatInstant(value.appeal_ends_at)}. Reactivation is possible until{' '}
        {formatInstant(value.reactivation_eligible_until)}. Billing stop: {value.billing_stop_state}.
      </Typography>
      <Typography>
        Your school’s data is kept. Data export stays open, also after service ends; each export still
        needs its usual permission.
      </Typography>
      {listed.length > 0 && (
        <Typography>
          The policy also lists {listed.map((path) => path.replace('_', ' ')).join(', ')}. These stay
          closed after service ends until the platform opens them.
        </Typography>
      )}
    </Alert>
  );
}
