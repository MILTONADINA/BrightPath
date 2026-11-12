import { useState, type ChangeEvent } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useCreateFacilityWorkOrder } from '@/hooks/useSecurityOperations';
import {
  EVIDENCE_KIND_PATTERN,
  UUID_PATTERN,
  newSecurityOpsIntentId,
} from './security-ops-shared';
import { SecurityOpsRefusal } from './SecurityOpsStates';

/**
 * US-33.4 / FR-001: create a facilities work order under facilities authority.
 * A linked security incident is an informational reference only: it grants no
 * maintenance access, assignment or approval.
 */
type Draft = { type_code: string; title: string; location_label: string; linked_security_incident_id: string };
const EMPTY: Draft = { type_code: '', title: '', location_label: '', linked_security_incident_id: '' };

export function SecurityWorkOrderCreateForm() {
  const create = useCreateFacilityWorkOrder();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [intentId, setIntentId] = useState(newSecurityOpsIntentId);
  const [failure, setFailure] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const edit = (f: keyof Draft) => (e: ChangeEvent<HTMLInputElement>) => {
    setDraft((d) => ({ ...d, [f]: e.target.value }));
    setIntentId(newSecurityOpsIntentId());
    setNotice(null);
  };
  const typeValid = EVIDENCE_KIND_PATTERN.test(draft.type_code.trim());
  const linkValid = draft.linked_security_incident_id.trim() === '' || UUID_PATTERN.test(draft.linked_security_incident_id.trim());
  const canSend =
    typeValid && linkValid && draft.title.trim() !== '' && draft.location_label.trim() !== '' && !create.isPending;

  const send = () => {
    if (!canSend) return;
    const body: Record<string, string> = {
      type_code: draft.type_code.trim(),
      title: draft.title.trim(),
      location_label: draft.location_label.trim(),
    };
    if (draft.linked_security_incident_id.trim()) {
      body.linked_security_incident_id = draft.linked_security_incident_id.trim();
    }
    create.mutate(
      { intentId, body },
      {
        onSuccess: () => {
          setDraft(EMPTY);
          setFailure(null);
          setIntentId(newSecurityOpsIntentId());
          setNotice('Work order recorded. It is open until facilities assigns it.');
        },
        onError: setFailure,
      },
    );
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, my: 2 }}>
      <Typography component="h2" variant="h6">
        New work order
      </Typography>
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); send(); }} aria-label="New work order">
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField id="wo-type" label="Work-order type code" value={draft.type_code} required
            error={draft.type_code !== '' && !typeValid}
            helperText="Lowercase letters, digits and underscores, as configured by facilities."
            onChange={edit('type_code')} inputProps={{ maxLength: 40 }} fullWidth />
          <TextField id="wo-title" label="Title" value={draft.title} required onChange={edit('title')}
            inputProps={{ maxLength: 200 }} fullWidth />
          <TextField id="wo-location" label="Location" value={draft.location_label} required
            onChange={edit('location_label')} inputProps={{ maxLength: 120 }} fullWidth />
          <TextField id="wo-incident" label="Related security incident ID (optional)"
            value={draft.linked_security_incident_id} error={!linkValid}
            helperText="Informational link only. It grants no maintenance access, assignment or approval."
            onChange={edit('linked_security_incident_id')} fullWidth />
          <Box>
            <Button type="submit" variant="contained" disabled={!canSend} sx={{ minHeight: 48 }}>
              {create.isPending ? 'Saving' : 'Record work order'}
            </Button>
          </Box>
        </Stack>
      </Box>
      <SecurityOpsRefusal error={failure} onRetry={canSend ? send : undefined} />
      {notice && <Alert severity="info" sx={{ mt: 2 }}>{notice}</Alert>}
    </Paper>
  );
}

export default SecurityWorkOrderCreateForm;
