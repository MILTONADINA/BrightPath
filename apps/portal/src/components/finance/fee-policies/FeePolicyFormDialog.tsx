import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { AcademicYear } from '@/hooks/useAcademicData/types';
import type { GradeLevel } from '@/lib/api/classes';
import { fetchFeeStructures } from '@/lib/api/financial/invoices';
import {
  createFeePolicyDraft,
  feePolicyErrorMessage,
  fetchFeePolicySchools,
  updateFeePolicyDraft,
  type CreateFeePolicyInput,
  type FeePolicyDueRule,
  type FeePolicyVersion,
  type UpdateFeePolicyInput,
} from '@/lib/api/financial/fee-policies';
import {
  FEE_POLICY_PROBLEM_LABELS,
  feePolicyDraftProblems,
  parseDiscountPrecedence,
} from '@/lib/api/financial/fee-policy-rules';
import { newOperationId } from './operation-id';
import { defaultFeePolicySchoolId } from './fee-policy-school-default';

interface FormState {
  name: string;
  academicYearId: string;
  schoolId: string;
  cohortMode: 'all' | 'grade';
  gradeLevelId: string;
  currency: string;
  dueRule: '' | FeePolicyDueRule;
  dueOffset: string;
  precedenceText: string;
  feeIds: string[];
}

function initialState(policy: FeePolicyVersion | null): FormState {
  return {
    name: policy?.name ?? '',
    academicYearId: policy?.academic_year_id ?? '',
    schoolId: policy?.organization_id ?? '',
    cohortMode: policy?.cohort_grade_level_id ? 'grade' : 'all',
    gradeLevelId: policy?.cohort_grade_level_id ?? '',
    currency: policy?.currency ?? '',
    dueRule: policy?.due_rule ?? '',
    dueOffset: policy?.due_offset === null || policy?.due_offset === undefined ? '' : String(policy.due_offset),
    precedenceText: policy?.discount_precedence.join(', ') ?? '',
    feeIds: policy?.fee_structure_ids ?? [],
  };
}

/** Draft fields as the server receives them. Incomplete drafts are allowed; publish checks them. */
function draftFields(form: FormState) {
  return {
    name: form.name.trim(),
    cohort_grade_level_id: form.cohortMode === 'grade' ? form.gradeLevelId || null : null,
    cohort_all_grades: form.cohortMode === 'all',
    currency: form.currency.trim().toUpperCase() || null,
    due_rule: form.dueRule || null,
    due_offset: form.dueOffset.trim() === '' ? null : Number(form.dueOffset),
    discount_precedence: parseDiscountPrecedence(form.precedenceText),
    fee_structure_ids: form.feeIds,
  };
}

interface Props {
  policy: FeePolicyVersion | null;
  academicYears: AcademicYear[];
  gradeLevels: GradeLevel[];
  /** The author's own school (profile), used to pre-select the school of a new draft. */
  userSchoolId: string | null;
  onClose: () => void;
  onSaved: (policy: FeePolicyVersion) => void;
}

export function FeePolicyFormDialog({ policy, academicYears, gradeLevels, userSchoolId, onClose, onSaved }: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initialState(policy));
  const attempt = useRef<{ id: string; digest: string } | null>(null);
  const isCreate = policy === null;
  const fields = draftFields(form);
  const feeYear = form.academicYearId;
  const feesQuery = useQuery({
    queryKey: ['fee-policy-fee-items', feeYear],
    queryFn: () => fetchFeeStructures(feeYear),
    enabled: feeYear !== '',
  });
  const schoolsQuery = useQuery({
    queryKey: ['fee-policy-schools'],
    queryFn: fetchFeePolicySchools,
    enabled: isCreate,
  });
  const schools = schoolsQuery.data ?? [];
  // A new draft is filed under one school. The author's own school or the only
  // school is pre-selected; a multi-school admin with neither must pick one.
  const schoolId = isCreate
    ? form.schoolId || defaultFeePolicySchoolId(schools, userSchoolId) || ''
    : (policy.organization_id ?? '');
  const schoolsReady = !isCreate || (!schoolsQuery.isPending && !schoolsQuery.isError);
  const problems = feePolicyDraftProblems(fields);

  const save = useMutation({
    mutationFn: async () => {
      // Same content = same operation (safe retry after a lost response); edited content = a new operation.
      const digest = JSON.stringify({ policy: policy?.id ?? null, revision: policy?.revision ?? null, schoolId, fields });
      const current = attempt.current?.digest === digest ? attempt.current : { id: newOperationId(), digest };
      attempt.current = current;
      if (policy === null) {
        const input: CreateFeePolicyInput = {
          ...fields,
          academic_year_id: form.academicYearId,
          organization_id: schoolId || null,
        };
        return createFeePolicyDraft(input, current.id);
      }
      const input: UpdateFeePolicyInput = { ...fields, expected_revision: policy.revision };
      return updateFeePolicyDraft(policy.id, input, current.id);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['fee-policies'] });
      onSaved(saved);
    },
  });

  const canSave =
    fields.name.length > 0 &&
    form.academicYearId !== '' &&
    schoolsReady &&
    (!isCreate || schools.length === 0 || schoolId !== '') &&
    !save.isPending;
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Dialog open onClose={save.isPending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isCreate ? 'New fee policy draft' : `Edit draft (revision ${policy.revision})`}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {save.isError && <Alert severity="error">{feePolicyErrorMessage(save.error, 'Could not save the draft.')}</Alert>}
          <TextField label="Policy name" value={form.name} onChange={(e) => set('name', e.target.value)} required inputProps={{ maxLength: 255 }} />
          <TextField
            select
            label="Academic year"
            value={form.academicYearId}
            onChange={(e) => setForm((prev) => ({ ...prev, academicYearId: e.target.value, feeIds: [] }))}
            disabled={!isCreate}
            helperText={isCreate ? 'Fixed once the draft is created.' : undefined}
            required
          >
            {academicYears.map((year) => (
              <MenuItem key={year.id} value={year.id}>{year.name}</MenuItem>
            ))}
          </TextField>
          {isCreate && schoolsQuery.isError && (
            <Alert severity="error">Your schools could not be loaded. Close and try again.</Alert>
          )}
          {isCreate && (
            <TextField
              select
              label="School"
              value={schoolId}
              onChange={(e) => set('schoolId', e.target.value)}
              disabled={schoolsQuery.isPending || schoolsQuery.isError || schools.length === 0}
              helperText={
                schoolsQuery.isPending
                  ? 'Loading your schools…'
                  : schools.length === 0
                    ? 'No school is available to you for fee policies.'
                    : 'The school this policy applies to. Fixed once the draft is created.'
              }
              required={schools.length > 0}
            >
              {schools.map((school) => (
                <MenuItem key={school.organization_id} value={school.organization_id}>{school.name}</MenuItem>
              ))}
            </TextField>
          )}
          <TextField select label="Cohort" value={form.cohortMode} onChange={(e) => set('cohortMode', e.target.value as 'all' | 'grade')}>
            <MenuItem value="all">All grades</MenuItem>
            <MenuItem value="grade">One grade level</MenuItem>
          </TextField>
          {form.cohortMode === 'grade' && (
            <TextField select label="Grade level" value={form.gradeLevelId} onChange={(e) => set('gradeLevelId', e.target.value)}>
              {gradeLevels.map((level) => (
                <MenuItem key={level.id} value={level.id}>{level.name}</MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            label="Currency (ISO 4217)"
            value={form.currency}
            onChange={(e) => set('currency', e.target.value.toUpperCase())}
            inputProps={{ maxLength: 3 }}
            placeholder="KES"
          />
          <Stack direction="row" spacing={2}>
            <TextField select label="Due rule" value={form.dueRule} onChange={(e) => set('dueRule', e.target.value as '' | FeePolicyDueRule)} sx={{ flex: 1 }}>
              <MenuItem value="">Not set</MenuItem>
              <MenuItem value="day_of_month">Day of month</MenuItem>
              <MenuItem value="days_after_issue">Days after issue</MenuItem>
            </TextField>
            <TextField label="Due offset" type="number" value={form.dueOffset} onChange={(e) => set('dueOffset', e.target.value)} sx={{ flex: 1 }} />
          </Stack>
          <TextField
            label="Discount order (highest first, comma-separated)"
            value={form.precedenceText}
            onChange={(e) => set('precedenceText', e.target.value)}
            helperText="Each discount name once. Example: sibling, staff"
          />
          <Typography variant="subtitle2">Fee items</Typography>
          {!feeYear && <Typography variant="body2" color="text.secondary">Choose an academic year first.</Typography>}
          {feesQuery.isError && <Alert severity="warning">Fee items could not be loaded. Try again.</Alert>}
          {(feesQuery.data ?? []).map((fee) => (
            <FormControlLabel
              key={fee.id}
              control={
                <Checkbox
                  checked={form.feeIds.includes(fee.id)}
                  onChange={(e) =>
                    set('feeIds', e.target.checked ? [...form.feeIds, fee.id] : form.feeIds.filter((id) => id !== fee.id))
                  }
                />
              }
              label={`${fee.name} (${fee.amount})`}
            />
          ))}
          {problems.length > 0 && (
            <Alert severity="info">
              Not publishable until this draft has {problems.map((p) => FEE_POLICY_PROBLEM_LABELS[p]).join('; ')}.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="contained" onClick={() => save.mutate()} disabled={!canSave}>
          Save draft
        </Button>
      </DialogActions>
    </Dialog>
  );
}
