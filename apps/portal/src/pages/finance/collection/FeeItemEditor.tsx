/**
 * Creates fee item version 1, or supersedes the current version with the
 * next one (FR-014, BP-FEE-ITEM-001). A supersede keeps the version's school,
 * period, cohort and currency (shown, not editable) and sends the version it
 * read as `expected_version`, so a stale screen is refused (409) instead of
 * overwriting someone else's change. Online-only; one intent per action.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createFeeItem, supersedeFeeItem } from './fee-item-api';
import {
  initialFeeItemForm,
  toCreateFields,
  toSupersedeFields,
  validateFeeItemForm,
  type FeeItemErrors,
  type FeeItemForm,
} from './fee-item-form';
import type { FeeItem } from './fee-item-types';
import { CollectionCommitNotices, CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { useCollectionAction } from './use-collection-action';
import { useVersionedCollectionEditor } from './use-versioned-collection-editor';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { FeeChoice } from './FeeChoice';
import { listed, useFeeChoices, useFeeSession } from './use-fee-choices';
import { ReplacesSelect } from './ReplacesSelect';
import { useReplacementTargets } from './replacement-targets';

const DUE_RULES = [
  { value: 'day_of_month', label: 'Day of the month (1-31)' },
  { value: 'days_after_issue', label: 'Days after the issue date (1-366)' },
] as const;

const toDueRule = (value: string): FeeItemForm['due_rule'] =>
  value === 'day_of_month' || value === 'days_after_issue' ? value : '';

type TextKey = Exclude<keyof FeeItemForm, 'due_rule'>;

const FIELDS: ReadonlyArray<{
  key: TextKey;
  label: string;
  scope: boolean;
  max: number;
  help?: string;
}> = [
  { key: 'name', label: 'Fee name', scope: false, max: 255 },
  {
    key: 'category',
    label: 'Category',
    scope: false,
    max: 50,
    help: 'For example tuition or levy.',
  },
  {
    key: 'amount',
    label: 'Amount',
    scope: false,
    max: 20,
    help: 'Exact amount with two decimals.',
  },
  { key: 'due_offset', label: 'Due offset', scope: false, max: 3 },
  { key: 'currency', label: 'Currency code (3 letters)', scope: true, max: 3 },
];

const SCOPE = ['currency', 'organization_id', 'academic_year_id', 'term_id', 'cohort_grade_level_id'] as const;

export function FeeItemEditor({
  item,
  onSaved,
  onSavedWithNewerInput,
  onCancel,
}: {
  /** The current version to supersede, or null to create a new fee item. */
  item: FeeItem | null;
  onSaved: (saved: FeeItem) => void;
  onSavedWithNewerInput?: (saved: FeeItem) => void;
  onCancel: () => void;
}) {
  const session = useFeeSession();
  const editor = useVersionedCollectionEditor(
    item,
    (row) => ({ ...initialFeeItemForm(row), organization_id: row?.organization_id ?? session.single }),
    onSaved,
    onSavedWithNewerInput,
    (current, saved) => {
      const savedForm = initialFeeItemForm(saved);
      return SCOPE.every(
        (key) => current[key].trim() === savedForm[key].trim()
      );
    }
  );
  const { resource } = editor;
  const form = { ...editor.form, organization_id: editor.form.organization_id || session.single };
  const { schools, years, grades, terms } = useFeeChoices(
    session, form.organization_id, form.academic_year_id, true, true
  );
  const validScope = listed(schools, form.organization_id) && listed(years, form.academic_year_id)
    && listed(grades, form.cohort_grade_level_id) && terms.status === 'ready'
    && (!form.term_id || listed(terms, form.term_id));
  const guardedLeave = useGuardedLeave();
  const targets = useReplacementTargets(
    item ? '' : form.organization_id, form.academic_year_id
  );
  const [errors, setErrors] = useState<FeeItemErrors>({});
  const creating = resource === null;
  const action = useCollectionAction((intentId) =>
    resource
      ? supersedeFeeItem(intentId, resource.id, toSupersedeFields(form, resource))
      : createFeeItem(intentId, toCreateFields(form))
  );

  const change = <K extends keyof FeeItemForm>(field: K, value: FeeItemForm[K]) => {
    // Changed input is a different request: drop any kept intent.
    if (action.phase === 'failed') action.abandon();
    if (field === 'academic_year_id' || field === 'organization_id') editor.change('term_id', '');
    if (field === 'organization_id') editor.change('cohort_grade_level_id', '');
    if (['organization_id', 'academic_year_id', 'category'].includes(field)) editor.change('replaces', '');
    setErrors({});
    editor.change(field, value);
  };

  /** Runs the save; the parent hears about it only from the server's 2xx. Retry uses the same path. */
  const persist = () => validScope && editor.persist(action.execute);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateFeeItemForm(form, { creating });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    await persist();
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        void submit(event);
      }}
      aria-labelledby="fee-item-editor-title"
    >
      <Typography id="fee-item-editor-title" variant="h6" component="h3" sx={{ mb: 1 }}>
        {item ? `Supersede ${item.name} (version ${item.version})` : 'New fee item'}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {item
          ? 'Saving retires this version and creates the next one. The school, period, grade level and currency stay the same. Issued invoices do not change.'
          : 'The school, period, grade level and currency are fixed when the fee item is created.'}
      </Typography>
      {action.failure && (
        <CollectionFailureNotice
          failure={action.failure}
          onRetry={validScope && action.failure.kind === 'indeterminate' ? () => void persist() : undefined}
        />
      )}
      <CollectionCommitNotices running={action.phase === 'running'} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <FeeChoice id="fee-item-school" label="School" list={schools} value={form.organization_id}
          fixed={!creating || session.schools.length <= 1} error={errors.organization_id}
          onChange={(value) => change('organization_id', value)} />
        <FeeChoice id="fee-item-year" label="Academic year" list={years} value={form.academic_year_id}
          fixed={!creating} error={errors.academic_year_id} onChange={(value) => change('academic_year_id', value)} />
        <FeeChoice id="fee-item-term" label="Term" list={terms} value={form.term_id}
          fixed={!creating} error={errors.term_id} onChange={(value) => change('term_id', value)} />
        <FeeChoice id="fee-item-grade" label="Grade level" list={grades} value={form.cohort_grade_level_id}
          fixed={!creating} error={errors.cohort_grade_level_id} onChange={(value) => change('cohort_grade_level_id', value)} />
        <TextField
          select
          id="fee-item-due-rule"
          label="Due rule"
          value={form.due_rule}
          onChange={(e) => change('due_rule', toDueRule(e.target.value))}
          error={Boolean(errors.due_rule)}
          helperText={errors.due_rule ?? 'Set the rule and its offset together.'}
          required
        >
          {DUE_RULES.map((rule) => (
            <MenuItem key={rule.value} value={rule.value} sx={{ minHeight: 48 }}>
              {rule.label}
            </MenuItem>
          ))}
        </TextField>
        {FIELDS.map((field) => (
          <TextField
            key={field.key}
            id={`fee-item-${field.key}`}
            label={field.label}
            value={form[field.key]}
            onChange={(e) => change(field.key, e.target.value)}
            error={Boolean(errors[field.key])}
            helperText={
              errors[field.key] ??
              (field.scope && !creating ? 'Fixed for this fee item.' : (field.help ?? ' '))
            }
            required={creating || !field.scope}
            disabled={field.scope && !creating}
            inputProps={{
              maxLength: field.max,
              ...(field.key === 'due_offset' ? { inputMode: 'numeric' } : {}),
            }}
          />
        ))}
        {creating && (
          <ReplacesSelect targets={targets} category={form.category}
            value={form.replaces} onChange={(value) => change('replaces', value)} />
        )}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
        <Button
          type="submit"
          variant="contained"
          disabled={!action.online || action.phase === 'running' || [schools, years, grades, terms].some(
            (list) => list.status === 'failed' || list.status === 'loading'
          )}
          sx={TARGET_SX}
        >
          {action.phase === 'running' ? 'Saving…' : item ? 'Save new version' : 'Save fee item'}
        </Button>
        <Button onClick={() => void guardedLeave(async () => onCancel())} sx={TARGET_SX}>
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
