/**
 * Creates a fee-policy draft or saves a new revision of one (FR-015). Every
 * field here exists in the declared DTO: `name` and `academic_year_id` on
 * create, the editable draft columns on both, and the editor's current
 * `revision` as the compare-and-set on an edit. There is no default school,
 * cohort, currency or due rule, and no amount or period field: fee amounts
 * live in the fee structures the policy references. The client checks only
 * for UX; the server decides (400 shape, 409 stale revision, 422 ambiguity).
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createFeeDraft, updateFeeDraft } from './collection-api';
import type { FeePolicyDueRule, FeePolicyVersion } from './collection-types';
import {
  initialFeeDraftForm,
  toCreateInput,
  toUpdateInput,
  validateFeeDraftForm,
  type FeeDraftForm,
} from './fee-policy-form';
import { CollectionCommitNotices, CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { useCollectionAction } from './use-collection-action';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { useVersionedCollectionEditor } from './use-versioned-collection-editor';
import { FeeChoice } from './FeeChoice';
import { listed, useFeeChoices, useFeeSession, useFeeItems, useFeeStructures } from './use-fee-choices';
import { FeeStructurePicker } from './FeeStructurePicker';

const DUE_RULES: { value: FeePolicyDueRule; label: string }[] = [
  { value: 'day_of_month', label: 'Day of the month (1-31)' },
  { value: 'days_after_issue', label: 'Days after the issue date (1-366)' },
];

export function FeeDraftEditor({
  draft,
  onSaved,
  onSavedWithNewerInput,
  onCancel,
}: {
  draft: FeePolicyVersion | null;
  onSaved: (saved: FeePolicyVersion) => void;
  onSavedWithNewerInput?: (saved: FeePolicyVersion) => void;
  onCancel: () => void;
}) {
  const session = useFeeSession();
  const editor = useVersionedCollectionEditor(
    draft,
    initialFeeDraftForm,
    onSaved,
    onSavedWithNewerInput,
    (current, saved) => current.academic_year_id === saved.academic_year_id &&
      (draft !== null || (current.organization_id || session.single) === saved.organization_id)
  );
  const { form, resource } = editor;
  const [errors, setErrors] = useState<Partial<Record<keyof FeeDraftForm, string>>>({});
  const creating = resource === null;
  // A lone school is inferred by the existing create operation. Only a choice
  // between schools needs its optional organization_id. An edit never sends it.
  const tenantWide = resource?.organization_id === null;
  const school = tenantWide ? '' : form.organization_id || session.single;
  const oneGrade = form.cohort === 'grade_level';
  const { schools, years, grades } = useFeeChoices(
    session, school, form.academic_year_id, oneGrade, false
  );
  const structures = useFeeStructures(
    session.key, listed(years, form.academic_year_id) ? form.academic_year_id : null,
    tenantWide ? null : school, oneGrade ? form.cohort_grade_level_id : ''
  );
  const items = useFeeItems(
    session.key, listed(years, form.academic_year_id) ? form.academic_year_id : null,
    tenantWide ? null : school, oneGrade ? form.cohort_grade_level_id : ''
  );
  const validScope = (tenantWide || listed(schools, school)) && listed(years, form.academic_year_id)
    && (!oneGrade || listed(grades, form.cohort_grade_level_id))
    && form.fee_structure_ids.length + form.fee_item_ids.length > 0
    && form.fee_structure_ids.every((id) => listed(structures, id))
    && form.fee_item_ids.every((id) => listed(items, id));
  const action = useCollectionAction((intentId) =>
    resource
      ? updateFeeDraft(intentId, resource.id, resource.revision, toUpdateInput(form, !!resource.fee_item_ids?.length))
      : createFeeDraft(intentId, toCreateInput(form))
  );

  // Cancel discards the edit, so it goes through the same guard as navigation.
  const guardedLeave = useGuardedLeave();

  const change = <K extends keyof FeeDraftForm>(field: K, value: FeeDraftForm[K]) => {
    // Changed input is a different request: drop any kept intent.
    if (action.phase === 'failed') action.abandon();
    if (field === 'organization_id' || field === 'academic_year_id') {
      editor.change('fee_structure_ids', []);
      editor.change('fee_item_ids', []);
    }
    if (field === 'organization_id' || field === 'cohort') editor.change('cohort_grade_level_id', '');
    setErrors({});
    editor.change(field, value);
  };

  /** Runs the save; the parent hears about it only from the server's 2xx. Retry uses the same path. */
  const persist = () => validScope && editor.persist(action.execute);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateFeeDraftForm(form, { creating });
    if (!tenantWide && !school) found.organization_id = 'Choose a school.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    await persist();
  };

  const heading = draft ? `Edit draft: ${draft.name}` : 'New fee draft';
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(event) => {
        void submit(event);
      }}
      aria-labelledby="fee-draft-editor-title"
    >
      <Typography id="fee-draft-editor-title" variant="h6" component="h3" sx={{ mb: 1 }}>
        {heading}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {draft
          ? 'Saving creates a new draft revision. Published versions and issued invoices do not change.'
          : 'The academic year and school scope are fixed when the draft is created.'}
      </Typography>
      {action.failure && (
        <CollectionFailureNotice
          failure={action.failure}
          onRetry={validScope && action.failure.kind === 'indeterminate' ? () => void persist() : undefined}
        />
      )}
      <CollectionCommitNotices running={action.phase === 'running'} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <TextField
          id="fee-draft-name"
          label="Fee name"
          value={form.name}
          onChange={(e) => change('name', e.target.value)}
          error={Boolean(errors.name)}
          helperText={errors.name ?? ' '}
          required
          inputProps={{ maxLength: 255 }}
        />
        {tenantWide ? <Typography>School: All schools</Typography> : (
          <FeeChoice id="fee-draft-school" label="School" list={schools} value={school}
            fixed={!creating || session.schools.length <= 1} error={errors.organization_id}
            onChange={(value) => change('organization_id', value)} />
        )}
        <FeeChoice id="fee-draft-academic-year" label="Academic year" list={years}
          value={form.academic_year_id} fixed={!creating} error={errors.academic_year_id}
          onChange={(value) => change('academic_year_id', value)} />
        <TextField
          select
          id="fee-draft-cohort-kind"
          label="Learner group"
          value={form.cohort}
          onChange={(e) => change('cohort', e.target.value as FeeDraftForm['cohort'])}
          helperText="Choose all grade levels or exactly one grade level."
        >
          <MenuItem value="all_grades" sx={{ minHeight: 48 }}>
            All grade levels
          </MenuItem>
          <MenuItem value="grade_level" sx={{ minHeight: 48 }}>
            One grade level
          </MenuItem>
        </TextField>
        {oneGrade && (
          <FeeChoice id="fee-draft-cohort-grade-level" label="Grade level" list={grades}
            value={form.cohort_grade_level_id} error={errors.cohort_grade_level_id}
            onChange={(value) => change('cohort_grade_level_id', value)} />
        )}
        <TextField
          id="fee-draft-currency"
          label="Currency code (3 letters)"
          value={form.currency}
          onChange={(e) => change('currency', e.target.value)}
          error={Boolean(errors.currency)}
          helperText={errors.currency ?? ' '}
          required
          inputProps={{ maxLength: 3 }}
        />
        <TextField
          select
          id="fee-draft-due-rule"
          label="Due rule"
          value={form.due_rule}
          onChange={(e) => change('due_rule', e.target.value as FeeDraftForm['due_rule'])}
          helperText="Set the rule and its offset together."
        >
          <MenuItem value="" sx={{ minHeight: 48 }}>
            Not set
          </MenuItem>
          {DUE_RULES.map((rule) => (
            <MenuItem key={rule.value} value={rule.value} sx={{ minHeight: 48 }}>
              {rule.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          id="fee-draft-due-offset"
          label="Due offset"
          value={form.due_offset}
          onChange={(e) => change('due_offset', e.target.value)}
          error={Boolean(errors.due_offset)}
          helperText={errors.due_offset ?? ' '}
          inputProps={{ inputMode: 'numeric', maxLength: 3 }}
        />
        <TextField
          id="fee-draft-discount-precedence"
          label="Discount order"
          value={form.discount_precedence}
          onChange={(e) => change('discount_precedence', e.target.value)}
          error={Boolean(errors.discount_precedence)}
          helperText={errors.discount_precedence ?? 'Highest first, separated by commas.'}
          required
          inputProps={{ maxLength: 600 }}
        />
        <FeeStructurePicker list={structures} value={form.fee_structure_ids}
          onChange={(ids) => change('fee_structure_ids', ids)} error={errors.fee_structure_ids} />
        {(items.rows.length > 0 || form.fee_item_ids.length > 0) && (
          <FeeStructurePicker label="Fee items" list={items} value={form.fee_item_ids}
            onChange={(ids) => change('fee_item_ids', ids)} />
        )}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
        <Button
          type="submit"
          variant="contained"
          disabled={!action.online || action.phase === 'running' || [years, grades, structures, ...(tenantWide ? [] : [schools])].some(
            (list) => list.status === 'failed' || list.status === 'loading'
          )}
          sx={TARGET_SX}
        >
          {action.phase === 'running' ? 'Saving…' : 'Save draft'}
        </Button>
        <Button onClick={() => void guardedLeave(async () => onCancel())} sx={TARGET_SX}>
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
