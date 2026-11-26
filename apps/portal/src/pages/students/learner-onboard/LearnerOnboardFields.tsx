/**
 * BP-LEARNER-ONBOARD-001 entry fields: the minimum data set only (LB-06-F01
 * constraint 3). Native selects and date inputs keep keyboard and screen-reader
 * operation and use the device's own date format (FR-007, BP-GLOBAL-AC-009).
 */
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { LEARNER_ONBOARD_GENDERS, type LearnerOnboardGender, type PublishedCohort } from '@/lib/api/learner-onboard';
import { LEARNER_ONBOARD_COPY as C, LEARNER_ONBOARD_GENDER_LABELS } from './learner-onboard.strings';
import type { LearnerOnboardDetails } from './useLearnerOnboard';

interface LearnerOnboardFieldsProps {
  value: LearnerOnboardDetails;
  cohorts: readonly PublishedCohort[];
  disabled: boolean;
  showErrors: boolean;
  onChange: (next: LearnerOnboardDetails) => void;
}

const nativeSelect = { select: { native: true }, inputLabel: { shrink: true } } as const;

export function LearnerOnboardFields({ value, cohorts, disabled, showErrors, onChange }: LearnerOnboardFieldsProps) {
  const set = <K extends keyof LearnerOnboardDetails>(key: K, next: LearnerOnboardDetails[K]) =>
    onChange({ ...value, [key]: next });
  const noName = value.first_name.trim() === '' && value.last_name.trim() === '';
  const missing = (field: string) => showErrors && field.trim() === '';

  return (
    <Stack spacing={2}>
      <TextField
        label={C.learnerNumber}
        value={value.learner_number}
        onChange={(e) => set('learner_number', e.target.value)}
        required
        disabled={disabled}
        error={missing(value.learner_number)}
        slotProps={{ htmlInput: { maxLength: 100, autoComplete: 'off' } }}
      />
      <TextField
        label={C.firstName}
        value={value.first_name}
        onChange={(e) => set('first_name', e.target.value)}
        disabled={disabled}
        error={showErrors && noName}
        helperText={showErrors && noName ? C.nameRequired : undefined}
        slotProps={{ htmlInput: { maxLength: 100, autoComplete: 'off' } }}
      />
      <TextField
        label={C.middleName}
        value={value.middle_name ?? ''}
        onChange={(e) => set('middle_name', e.target.value)}
        disabled={disabled}
        slotProps={{ htmlInput: { maxLength: 100, autoComplete: 'off' } }}
      />
      <TextField
        label={C.lastName}
        value={value.last_name}
        onChange={(e) => set('last_name', e.target.value)}
        disabled={disabled}
        error={showErrors && noName}
        slotProps={{ htmlInput: { maxLength: 100, autoComplete: 'off' } }}
      />
      <TextField
        label={C.dateOfBirth}
        type="date"
        value={value.date_of_birth}
        onChange={(e) => set('date_of_birth', e.target.value)}
        required
        disabled={disabled}
        error={missing(value.date_of_birth)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        select
        label={C.gender}
        value={value.gender}
        onChange={(e) => set('gender', e.target.value as LearnerOnboardGender)}
        required
        disabled={disabled}
        slotProps={nativeSelect}
      >
        {LEARNER_ONBOARD_GENDERS.map((gender) => (
          <option key={gender} value={gender}>
            {LEARNER_ONBOARD_GENDER_LABELS[gender]}
          </option>
        ))}
      </TextField>
      <TextField
        select
        label={C.cohort}
        value={value.cohort_version_id}
        onChange={(e) => set('cohort_version_id', e.target.value)}
        required
        disabled={disabled}
        error={missing(value.cohort_version_id)}
        slotProps={nativeSelect}
      >
        <option value="" disabled>
          {C.cohort}
        </option>
        {cohorts.map((cohort) => (
          <option key={cohort.id} value={cohort.id}>
            {cohort.name}
          </option>
        ))}
      </TextField>
      <TextField
        label={C.effectiveFrom}
        type="date"
        value={value.effective_from}
        onChange={(e) => set('effective_from', e.target.value)}
        required
        disabled={disabled}
        error={missing(value.effective_from)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
    </Stack>
  );
}
