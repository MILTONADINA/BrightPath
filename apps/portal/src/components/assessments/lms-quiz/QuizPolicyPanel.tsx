import { useRef, useState, type ChangeEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  bindLmsQuizPolicy,
  parseLmsQuizError,
  type LmsQuizApiError,
  type LmsQuizPolicy,
} from '@/lib/api/lms/lms-quiz.fetch';
import QuizErrorAlert from './QuizErrorAlert';
import { newIntentId } from './quiz-session-state';
import {
  EMPTY_POLICY_FORM,
  EXPLANATION_POLICIES,
  POLICY_GROUPS,
  policyFormErrors,
  toPolicyInput,
  type PolicyField,
  type PolicyForm,
} from './quiz-policy-form';

interface QuizPolicyPanelProps {
  quizId: string;
  policy: LmsQuizPolicy | null;
  onBound: (policy: LmsQuizPolicy) => void;
}

/**
 * Binds one immutable policy version (FR-002): score, publication,
 * timing/accommodation, attempt, delivery and integrity. Required fields are
 * marked with an asterisk and the word "Required" (not colour alone).
 */
export default function QuizPolicyPanel({ quizId, policy, onBound }: QuizPolicyPanelProps) {
  const [form, setForm] = useState<PolicyForm>(EMPTY_POLICY_FORM);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<LmsQuizApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const intent = useRef(newIntentId());
  const errors = policyFormErrors(form);
  const invalid = Object.keys(errors).length > 0;

  const set = (name: keyof PolicyForm, value: string) => {
    intent.current = newIntentId();
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const bind = async () => {
    setTouched(true);
    if (invalid) return;
    setSaving(true);
    setError(null);
    try {
      const bound = await bindLmsQuizPolicy(intent.current, quizId, toPolicyInput(form));
      onBound(bound);
      intent.current = newIntentId();
    } catch (e) {
      setError(parseLmsQuizError(e));
    } finally {
      setSaving(false);
    }
  };

  const renderField = (f: PolicyField) => {
    const message = errors[f.name];
    const showError = touched && Boolean(message);
    const common = {
      id: `quiz-policy-${f.name}`,
      label: f.label,
      required: f.required,
      value: form[f.name],
      disabled: saving,
      error: showError,
      helperText: showError ? message : f.required ? 'Required' : 'Optional',
      onChange: (e: ChangeEvent<HTMLInputElement>) => set(f.name, e.target.value),
      sx: { minWidth: 260 },
    };
    if (f.kind === 'bool') {
      return (
        <TextField key={f.name} select {...common}>
          <MenuItem value="true">Yes</MenuItem>
          <MenuItem value="false">No</MenuItem>
        </TextField>
      );
    }
    if (f.kind === 'explanation') {
      return (
        <TextField key={f.name} select {...common}>
          {EXPLANATION_POLICIES.map((p) => (
            <MenuItem key={p} value={p}>
              {p}
            </MenuItem>
          ))}
        </TextField>
      );
    }
    return (
      <TextField
        key={f.name}
        {...common}
        inputProps={{ inputMode: f.kind === 'int' ? 'numeric' : f.kind === 'decimal' ? 'decimal' : 'text', maxLength: 200 }}
      />
    );
  };

  return (
    <Box component="section" aria-labelledby={`quiz-policy-heading-${quizId}`} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id={`quiz-policy-heading-${quizId}`} variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        Policy (fields marked * are required)
      </Typography>
      {policy && (
        <Alert severity="success">
          Policy version {policy.version_no} is bound
          {typeof policy.max_score === 'string' ? ` (maximum score ${policy.max_score})` : ''}. Binding
          again creates a new immutable version.
        </Alert>
      )}
      <QuizErrorAlert error={error} />
      {POLICY_GROUPS.map((group) => (
        <Box key={group.title} component="fieldset" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
          <Box component="legend" sx={{ px: 1, fontWeight: 600 }}>
            {group.title}
          </Box>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>{group.fields.map(renderField)}</Box>
        </Box>
      ))}
      {touched && invalid && (
        <Typography role="status" color="error">
          {Object.keys(errors).length} field(s) need attention before the policy can be bound.
        </Typography>
      )}
      <Box>
        <Button variant="contained" onClick={() => { void bind(); }} disabled={saving} sx={{ minHeight: 48 }}>
          {saving ? 'Binding…' : 'Bind policy version'}
        </Button>
      </Box>
    </Box>
  );
}
