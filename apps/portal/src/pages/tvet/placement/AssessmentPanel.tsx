/**
 * US-92.5: record placement assessments in the schema the accreditor
 * approved, per independently required assessor role. The form is built from
 * GET /tvet/attachments/:id/assessment-requirements; there is no free 0-100
 * score field, no default value and no averaging. A PLACEMENT.SCHEMA.MISMATCH
 * refusal lists the missing components and the roles that must record them.
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import type { AssessmentComponentOutcome, AssessmentRequirements, PlacementRecord } from '@/lib/api/tvet/placement-detail';
import {
  useOperationIntent,
  usePlacementAssessmentRequirements,
  useRecordPlacementAssessment,
} from '@/hooks/useTvet/placementDetail';
import { AssessmentComponentField } from './AssessmentComponentField';
import { componentValueProblem } from './AssessmentComponentField.helpers';
import { classifyPlacementError, type PlacementError, type SchemaMismatchDetails } from './placementErrors';
import { assessBlockReason } from './placementGuards';
import { LoadErrorView, PanelSkeleton, RefusalAlert } from './PlacementStateViews';

export function SchemaMismatchList({ mismatch, schema }: { mismatch: SchemaMismatchDetails; schema?: AssessmentRequirements }) {
  const labelOf = (key: string) => schema?.components.find((c) => c.component_key === key)?.label ?? key;
  return (
    <Alert severity="error" role="alert" sx={{ my: 2 }}>
      <AlertTitle>The submission does not match the approved schema</AlertTitle>
      {mismatch.missing_components.length > 0 && (
        <Typography variant="body2">Missing components: {mismatch.missing_components.map(labelOf).join(', ')}</Typography>
      )}
      {mismatch.unknown_components.length > 0 && (
        <Typography variant="body2">Not in the schema: {mismatch.unknown_components.join(', ')}</Typography>
      )}
      {mismatch.duplicate_components.length > 0 && (
        <Typography variant="body2">Recorded twice: {mismatch.duplicate_components.map(labelOf).join(', ')}</Typography>
      )}
      {mismatch.invalid_outcomes.length > 0 && (
        <Typography variant="body2">Outside the scale: {mismatch.invalid_outcomes.map(labelOf).join(', ')}</Typography>
      )}
      {mismatch.required.length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 1, pl: 3 }} aria-label="Required components and assessor roles">
          {mismatch.required.map((r) => (
            <li key={r.component_key}>
              <Typography variant="body2">{labelOf(r.component_key)}: recorded separately by {r.required_roles.join(' and ')}</Typography>
            </li>
          ))}
        </Box>
      )}
    </Alert>
  );
}

export interface AssessmentPanelProps {
  placement: PlacementRecord;
  onRecorded: (outcomes: AssessmentComponentOutcome[]) => void;
}

export function AssessmentPanel({ placement, onRecorded }: AssessmentPanelProps) {
  const blocked = assessBlockReason(placement);
  const requirements = usePlacementAssessmentRequirements(placement.id, blocked === null);
  const record = useRecordPlacementAssessment(placement.id);
  const intent = useOperationIntent();
  const [role, setRole] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [showProblems, setShowProblems] = useState(false);
  const [error, setError] = useState<PlacementError | null>(null);
  const [recorded, setRecorded] = useState<AssessmentComponentOutcome[]>([]);

  const schema = requirements.data;
  const roles = useMemo(
    () => Array.from(new Set((schema?.components ?? []).flatMap((c) => c.required_roles))).sort(),
    [schema],
  );
  const forRole = (schema?.components ?? []).filter((c) => c.required_roles.includes(role));

  const submit = async () => {
    setShowProblems(true);
    setError(null);
    if (!schema || !role || forRole.some((c) => componentValueProblem(c, values[c.component_key] ?? '') !== null)) return;
    try {
      const result = await record.mutateAsync({
        intent_id: intent.intent,
        schema_version: schema.schema_version,
        role,
        outcomes: forRole.map((c) => ({ component_key: c.component_key, outcome: values[c.component_key] })),
      });
      intent.renew();
      setRecorded((prev) => [...prev, ...result.outcomes]);
      onRecorded(result.outcomes);
      setValues({});
      setShowProblems(false);
    } catch (err) {
      const typed = classifyPlacementError(err);
      setError(typed);
      if (!typed.retrySameIntent) intent.renew();
    }
  };

  return (
    <Box component="section" aria-labelledby="placement-assessment-heading" sx={{ mt: 4 }}>
      <Typography id="placement-assessment-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Assessment
      </Typography>
      {blocked ? (
        <Typography variant="body2" color="text.secondary">{blocked}</Typography>
      ) : requirements.isLoading ? (
        <PanelSkeleton label="Loading assessment schema" />
      ) : requirements.error ? (
        classifyPlacementError(requirements.error).kind === 'schema_unconfigured' ? (
          <RefusalAlert error={classifyPlacementError(requirements.error)} />
        ) : (
          <LoadErrorView error={classifyPlacementError(requirements.error)} onRetry={() => void requirements.refetch()} />
        )
      ) : schema ? (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Approved schema version {schema.schema_version} ({schema.accreditor_ref}). Each required assessor role
            records its own components; results are never averaged here.
          </Typography>
          {error?.mismatch ? (
            <SchemaMismatchList mismatch={error.mismatch} schema={schema} />
          ) : (
            error && <RefusalAlert error={error} onReload={() => { setError(null); void requirements.refetch(); }} onRetry={() => void submit()} />
          )}
          <FormControl fullWidth required sx={{ mb: 2 }}>
            <InputLabel id="assessment-role-label">Assessor role</InputLabel>
            <Select
              labelId="assessment-role-label"
              label="Assessor role"
              value={role}
              onChange={(e) => { setRole(String(e.target.value)); setValues({}); setShowProblems(false); }}
            >
              {roles.map((r) => (
                <MenuItem key={r} value={r} sx={{ minHeight: 48 }}>{r}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {role === '' ? (
            <Typography variant="body2" color="text.secondary">Choose the role you are assessing in to see its components.</Typography>
          ) : (
            forRole.map((c) => (
              <AssessmentComponentField
                key={c.component_key}
                component={c}
                value={values[c.component_key] ?? ''}
                onChange={(v) => setValues((prev) => ({ ...prev, [c.component_key]: v }))}
                showProblem={showProblems}
              />
            ))
          )}
          <Button
            variant="contained"
            onClick={() => void submit()}
            disabled={role === '' || record.isPending}
            aria-describedby={role === '' ? 'assessment-submit-reason' : undefined}
            sx={{ minHeight: 48 }}
          >
            Record assessment
          </Button>
          {role === '' && (
            <Typography id="assessment-submit-reason" variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Choose an assessor role first.
            </Typography>
          )}
          {recorded.length > 0 && (
            <Typography role="status" variant="body2" sx={{ mt: 2 }}>
              Recorded {recorded.length} component outcome{recorded.length === 1 ? '' : 's'} in this session.
            </Typography>
          )}
        </>
      ) : null}
    </Box>
  );
}
