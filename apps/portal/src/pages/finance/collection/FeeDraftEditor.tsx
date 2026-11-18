/**
 * Creates a fee-policy draft or saves a new version of one. Every scope field
 * is explicit: there is no default school, cohort, currency or due rule, and
 * a fee never applies to "all students" by omission. The client checks only
 * for UX; the server decides (422 ambiguity, 409 stale version).
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createFeeDraft, updateFeeDraft } from './collection-api';
import { isCurrencyCode, isExactDecimal } from './collection-money';
import type { FeeDraftInput, FeeDraftSummary } from './collection-types';
import { CollectionFailureNotice, TARGET_SX } from './CollectionStates';
import { useCollectionAction } from './use-collection-action';

type Field = keyof FeeDraftInput;

const LABELS: Record<Field, string> = {
  name: 'Fee name',
  period: 'Period',
  cohort: 'Learner group',
  currency: 'Currency code (3 letters)',
  amount: 'Amount',
  due_rule: 'Due rule',
};

const ORDER: Field[] = ['name', 'period', 'cohort', 'currency', 'amount', 'due_rule'];

function initial(draft: FeeDraftSummary | null): FeeDraftInput {
  return {
    name: draft?.name ?? '',
    period: draft?.scope.period ?? '',
    cohort: draft?.scope.cohort ?? '',
    currency: draft?.amount?.currency ?? draft?.scope.currency ?? '',
    amount: draft?.amount?.amount ?? '',
    due_rule: draft?.scope.due_rule ?? '',
  };
}

export function validateDraftInput(input: FeeDraftInput): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const field of ORDER) {
    if (!input[field].trim()) errors[field] = `${LABELS[field]} is required.`;
  }
  if (input.currency && !isCurrencyCode(input.currency.trim())) {
    errors.currency = 'Enter a 3-letter currency code in capitals.';
  }
  if (input.amount && !isExactDecimal(input.amount)) {
    errors.amount = 'Enter the amount using digits, with an optional decimal part.';
  }
  return errors;
}

export function FeeDraftEditor({
  draft,
  onSaved,
  onCancel,
}: {
  draft: FeeDraftSummary | null;
  onSaved: (saved: FeeDraftSummary) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<FeeDraftInput>(() => initial(draft));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const trimmed = (): FeeDraftInput => ({
    ...values,
    currency: values.currency.trim(),
    amount: values.amount.trim(),
  });
  const action = useCollectionAction((intentId) =>
    draft
      ? updateFeeDraft(intentId, draft.id, draft.version, trimmed())
      : createFeeDraft(intentId, trimmed()),
  );

  const change = (field: Field, value: string) => {
    // Changed input is a different request: drop any kept intent.
    if (action.phase === 'failed') action.abandon();
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateDraftInput(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await action.execute();
    if (saved) onSaved(saved);
  };

  const heading = draft ? `Edit draft: ${draft.name}` : 'New fee draft';
  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="fee-draft-editor-title">
      <Typography id="fee-draft-editor-title" variant="h6" component="h3" sx={{ mb: 1 }}>
        {heading}
      </Typography>
      {draft && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Saving creates a new draft version. Published versions and issued invoices do not change.
        </Typography>
      )}
      {action.failure && (
        <CollectionFailureNotice
          failure={action.failure}
          onRetry={action.failure.kind === 'indeterminate' ? () => void action.execute() : undefined}
        />
      )}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        {ORDER.map((field) => (
          <TextField
            key={field}
            id={`fee-draft-${field}`}
            label={LABELS[field]}
            value={values[field]}
            onChange={(e) => change(field, e.target.value)}
            error={Boolean(errors[field])}
            helperText={errors[field] ?? (field === 'due_rule' ? 'For example: due on a named date in the school calendar.' : ' ')}
            required
            inputProps={{
              maxLength: field === 'currency' ? 3 : 200,
              ...(field === 'amount' ? { inputMode: 'decimal' as const } : {}),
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
          {action.phase === 'running' ? 'Saving…' : 'Save draft'}
        </Button>
        <Button onClick={onCancel} sx={TARGET_SX}>
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
