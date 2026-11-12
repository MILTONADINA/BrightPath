import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import {
  useRegisterSecurityVisitorEntry,
  type VisitorOptionalField,
} from '@/hooks/useSecurityOperations';
import {
  SECURITY_OPS_UI_COPY,
  SECURITY_VISITOR_FIELD_NOT_PERMITTED,
  SECURITY_VISITOR_IDENTITY_REQUIRED,
  newSecurityOpsIntentId,
  securityOpsCode,
  securityOpsDetailList,
} from './security-ops-shared';
import { SecurityOpsRefusal } from './SecurityOpsStates';

/**
 * US-33.1 / FR-013: register a purpose-limited visitor entry. Name and purpose
 * are always asked; host is optional. A document number, phone or email is
 * shown ONLY after the server names it as required by the school's configured
 * entry procedure (SECURITY.VISITOR.IDENTITY_REQUIRED details.fields). Nothing
 * else is collected by default. Input is preserved on every refusal.
 */
type BaseField = 'visitor_name' | 'purpose' | 'host_name';
type Draft = Record<BaseField | VisitorOptionalField, string>;

const EMPTY: Draft = {
  visitor_name: '',
  purpose: '',
  host_name: '',
  id_document_number: '',
  phone: '',
  email: '',
};

export const VISITOR_FIELD_LABELS: Record<BaseField | VisitorOptionalField, string> = {
  visitor_name: 'Visitor name',
  purpose: 'Purpose of visit',
  host_name: 'Person or office visited (optional)',
  id_document_number: 'Identity document number',
  phone: 'Phone',
  email: 'Email',
};

const KNOWN_OPTIONAL: readonly string[] = ['id_document_number', 'phone', 'email'];
const isOptionalField = (f: string): f is VisitorOptionalField => KNOWN_OPTIONAL.includes(f);

export function SecurityVisitorEntryForm() {
  const register = useRegisterSecurityVisitorEntry();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [procedureFields, setProcedureFields] = useState<VisitorOptionalField[]>([]);
  const [intentId, setIntentId] = useState(newSecurityOpsIntentId);
  const [failure, setFailure] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const edit = (field: keyof Draft) => (e: ChangeEvent<HTMLInputElement>) => {
    setDraft((d) => ({ ...d, [field]: e.target.value }));
    // A changed request is a new intent; an unchanged retry replays the old one.
    setIntentId(newSecurityOpsIntentId());
    setNotice(null);
  };

  const canSubmit =
    draft.visitor_name.trim() !== '' &&
    draft.purpose.trim() !== '' &&
    procedureFields.every((f) => draft[f].trim() !== '') &&
    !register.isPending;

  const send = () => {
    if (!canSubmit) return;
    const body: Record<string, string> = {
      visitor_name: draft.visitor_name.trim(),
      purpose: draft.purpose.trim(),
    };
    if (draft.host_name.trim()) body.host_name = draft.host_name.trim();
    for (const f of procedureFields) body[f] = draft[f].trim();
    register.mutate(
      { intentId, body },
      {
        onSuccess: () => {
          setDraft(EMPTY);
          setIntentId(newSecurityOpsIntentId());
          setFailure(null);
          setNotice(SECURITY_OPS_UI_COPY.visitorProcedureRecorded);
        },
        onError: (err) => {
          setFailure(err);
          const code = securityOpsCode(err);
          const named = securityOpsDetailList(err, 'fields').filter(isOptionalField);
          if (code === SECURITY_VISITOR_IDENTITY_REQUIRED) {
            setProcedureFields((prev) => [...new Set([...prev, ...named])]);
          } else if (code === SECURITY_VISITOR_FIELD_NOT_PERMITTED) {
            setProcedureFields((prev) => prev.filter((f) => !named.includes(f)));
            setDraft((d) => {
              const next = { ...d };
              for (const f of named) next[f] = '';
              return next;
            });
            setIntentId(newSecurityOpsIntentId());
          } else if (code === 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST') {
            setIntentId(newSecurityOpsIntentId());
          }
        },
      },
    );
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send();
  };

  const field = (name: keyof Draft, required: boolean, type = 'text') => (
    <TextField
      key={name}
      id={`visitor-${name}`}
      label={VISITOR_FIELD_LABELS[name]}
      value={draft[name]}
      onChange={edit(name)}
      required={required}
      type={type}
      fullWidth
      inputProps={{ maxLength: name === 'purpose' ? 200 : name === 'email' ? 254 : 120 }}
    />
  );

  return (
    <Paper variant="outlined" sx={{ p: 2, my: 2 }}>
      <Typography component="h2" variant="h6">
        Record a visitor entry
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Records that staff performed the school&apos;s entry procedure. It does not grant
        access, open a door or replace the physical entry check.
      </Typography>
      <Box component="form" onSubmit={submit} noValidate aria-label="Record a visitor entry">
        <Stack spacing={2}>
          {field('visitor_name', true)}
          {field('purpose', true)}
          {field('host_name', false)}
          {procedureFields.map((f) => field(f, true, f === 'email' ? 'email' : 'text'))}
          <Box>
            <Button type="submit" variant="contained" disabled={!canSubmit} sx={{ minHeight: 48 }}>
              {register.isPending ? 'Saving' : 'Record entry'}
            </Button>
          </Box>
        </Stack>
      </Box>
      <SecurityOpsRefusal error={failure} onRetry={canSubmit ? send : undefined} />
      {notice && (
        <Alert severity="info" sx={{ mt: 2 }} data-testid="visitor-entry-notice">
          {notice}
        </Alert>
      )}
    </Paper>
  );
}

export default SecurityVisitorEntryForm;
