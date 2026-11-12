/**
 * Editable value fields shared by the define form and the change dialog (US-02.2): policy version,
 * maximum, unit, weight, date and responsible actors. The responsible-actor picker offers only the
 * live holders of the chosen subject, cohort and period (backend read; no free text).
 */
import Autocomplete from '@mui/material/Autocomplete';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import type { AssessmentPolicyVersion, KeysetPage } from './assessment-screen-shared';
import type { AssignmentHolder, DefinitionValues } from './assessment-definition-draft';

export interface HolderScope {
  organizationId: string;
  subject_id: string;
  cohort_id: string;
  period_id: string;
}

interface Props {
  values: DefinitionValues;
  errors: Record<string, string>;
  policies: AssessmentPolicyVersion[];
  holderScope: HolderScope | null;
  onChange: (patch: Partial<DefinitionValues>) => void;
}

export default function AssessmentDefinitionValueFields({
  values,
  errors,
  policies,
  holderScope,
  onChange,
}: Props) {
  const holdersQuery = useQuery({
    queryKey: ['assessment-assignment-holders', holderScope],
    enabled: holderScope !== null,
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssignmentHolder>>(
        '/academic/assessment-assignments/holders',
        {
          params: {
            organization_id: holderScope?.organizationId,
            subject_id: holderScope?.subject_id,
            cohort_id: holderScope?.cohort_id,
            period_id: holderScope?.period_id,
            limit: 100,
          },
        }
      );
      return response.data.items;
    },
  });
  const holders = holdersQuery.data ?? [];
  const chosen = holders.filter((h) => values.responsible_actor_ids.includes(h.actor_id));

  return (
    <Stack spacing={2}>
      <TextField
        select
        label="Grading policy version"
        value={values.policy_version_id}
        onChange={(e) => onChange({ policy_version_id: e.target.value })}
        error={Boolean(errors.policy_version_id)}
        helperText={errors.policy_version_id}
      >
        {policies.map((policy) => (
          <MenuItem key={policy.id} value={policy.id}>
            Version {policy.version}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Maximum score"
        value={values.max_score}
        onChange={(e) => onChange({ max_score: e.target.value })}
        error={Boolean(errors.max_score)}
        helperText={errors.max_score ?? 'Exact decimal, up to four decimal places'}
        inputProps={{ inputMode: 'decimal' }}
      />
      <TextField
        label="Unit"
        value={values.unit}
        onChange={(e) => onChange({ unit: e.target.value })}
        error={Boolean(errors.unit)}
        helperText={errors.unit}
      />
      <TextField
        label="Weight (percentage points)"
        value={values.weight}
        onChange={(e) => onChange({ weight: e.target.value })}
        error={Boolean(errors.weight)}
        helperText={errors.weight}
        inputProps={{ inputMode: 'decimal' }}
      />
      <TextField
        label="Assessment date"
        type="date"
        value={values.assessment_date}
        onChange={(e) => onChange({ assessment_date: e.target.value })}
        error={Boolean(errors.assessment_date)}
        helperText={errors.assessment_date}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {holderScope !== null && holdersQuery.isPending ? (
        <Skeleton variant="rounded" height={56} aria-label="Loading responsible people" />
      ) : (
        <Autocomplete
          multiple
          options={holders}
          value={chosen}
          disabled={holderScope === null}
          getOptionLabel={(option) => option.display_name}
          isOptionEqualToValue={(a, b) => a.actor_id === b.actor_id}
          onChange={(_event, next) =>
            onChange({ responsible_actor_ids: next.map((h) => h.actor_id) })
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Responsible people"
              error={Boolean(errors.responsible_actor_ids) || holdersQuery.isError}
              helperText={
                errors.responsible_actor_ids ??
                (holdersQuery.isError
                  ? 'The list of responsible people could not be loaded. Try again.'
                  : holderScope === null
                    ? 'Choose the subject, cohort and period first.'
                    : 'Only people assigned to this subject, cohort and period are listed.')
              }
            />
          )}
        />
      )}
    </Stack>
  );
}
