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
  { key: 'organization_id', label: 'School (UUID)', scope: true, max: 36 },
  { key: 'academic_year_id', label: 'Academic year (UUID)', scope: true, max: 36 },
  {
    key: 'term_id',
    label: 'Term (UUID, optional)',
    scope: true,
    max: 36,
    help: 'Leave empty for a year-wide fee.',
  },
  { key: 'cohort_grade_level_id', label: 'Grade level (UUID)', scope: true, max: 36 },
];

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
  const editor = useVersionedCollectionEditor(
    item,
    initialFeeItemForm,
    onSaved,
    onSavedWithNewerInput,
    (current, saved) => {
      const savedForm = initialFeeItemForm(saved);
      return FIELDS.filter((field) => field.scope).every(
        ({ key }) => current[key].trim() === savedForm[key].trim()
      );
    }
  );
  const { form, resource } = editor;
  const guardedLeave = useGuardedLeave();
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
    editor.change(field, value);
  };

  /** Runs the save; the parent hears about it only from the server's 2xx. Retry uses the same path. */
  const persist = () => editor.persist(action.execute);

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
          onRetry={action.failure.kind === 'indeterminate' ? () => void persist() : undefined}
        />
      )}
      <CollectionCommitNotices running={action.phase === 'running'} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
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
            required={field.key !== 'term_id' && (creating || !field.scope)}
            disabled={field.scope && !creating}
            inputProps={{
              maxLength: field.max,
              ...(field.key === 'due_offset' ? { inputMode: 'numeric' } : {}),
            }}
          />
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
        <Button
          type="submit"
          variant="contained"
          disabled={!action.online || action.phase === 'running'}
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
