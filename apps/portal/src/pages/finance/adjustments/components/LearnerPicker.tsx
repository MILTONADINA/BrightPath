/** Learner selector for the record-settlement form, with its read states. */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import type { StatementLearners } from '../useStatementLearners';
import { LoadingState } from './AdjustmentsStatus';
import { SelectInput } from './FormFields';

export function LearnerPicker(props: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled: boolean;
  learners: StatementLearners;
}) {
  const { learners, ...field } = props;
  if (learners.status === 'loading') return <LoadingState label="Loading learners." />;
  if (learners.status === 'disabled') {
    return (
      <Alert severity="info" role="alert" sx={{ my: 2 }}>
        This is not available in your school&apos;s release.
      </Alert>
    );
  }
  if (learners.status === 'no_school') {
    return (
      <Alert severity="info" role="alert" sx={{ my: 2 }}>
        No school is selected for your account, so learners cannot be listed.
      </Alert>
    );
  }
  if (learners.status === 'failed') {
    return (
      <Alert
        severity="error"
        role="alert"
        sx={{ my: 2 }}
        action={
          <Button type="button" color="inherit" onClick={learners.retry} sx={{ minHeight: 48 }}>
            Retry
          </Button>
        }
      >
        Could not load. Try again.
      </Alert>
    );
  }
  if (learners.options.length === 0) {
    return (
      <Alert severity="info" sx={{ my: 2 }}>
        No learners were found for your school.
      </Alert>
    );
  }
  return (
    <SelectInput
      {...field}
      label="Learner"
      placeholder="Choose the learner"
      options={learners.options}
      required
    />
  );
}
