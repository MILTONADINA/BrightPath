/**
 * Issue or supersede a versioned offer (FR-006, BP-ADMISSION-OFFER-ISSUE-001).
 * Requires an ADMIT decision. `base_offer_version` is the current offer version
 * the issuer read (0 when none), so a concurrent supersession is a stale base.
 * The school-local deadline is a calendar date; the expiry instant is entered in
 * the device timezone, which is named on screen and sent as an absolute instant.
 */
import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  issueAdmissionsOffer,
  type AdmissionsApplicationReadModel,
  type IssueOfferBody,
} from '@/lib/api/admissions-api';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'device timezone';

export function IssueOfferForm({
  app, organizationId, onSaved,
}: {
  app: AdmissionsApplicationReadModel;
  organizationId: string;
  onSaved: () => void;
}) {
  const decision = app.decision;
  const [terms, setTerms] = useState('');
  const [deadline, setDeadline] = useState('');
  const [expiresLocal, setExpiresLocal] = useState('');
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<IssueOfferBody, 'intent_id' | 'organization_id'>) =>
      issueAdmissionsOffer(decision?.id ?? '', { ...body, intent_id: intentId, organization_id: organizationId }),
    [decision?.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);

  if (!decision || decision.outcome !== 'ADMIT') {
    return (
      <Typography sx={{ mb: 3 }}>
        An offer can be issued only after an ADMIT decision is recorded.
      </Typography>
    );
  }

  const expiresAt = expiresLocal ? new Date(expiresLocal) : null;
  const expiresValid = !!expiresAt && !Number.isNaN(expiresAt.getTime());
  const valid = terms.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(deadline) && expiresValid;

  const submit = async () => {
    setTouched(true);
    if (!valid || !expiresAt) return;
    const saved = await intent.submit({
      terms_version: terms.trim(),
      local_deadline: deadline,
      expires_at: expiresAt.toISOString(),
      base_offer_version: app.current_offer?.offer_version ?? 0,
    });
    if (saved) onSaved();
  };

  return (
    <Box component="section" aria-labelledby="admissions-issue-offer-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-issue-offer-heading" variant="h6" component="h3" gutterBottom>
        {app.current_offer ? `Supersede offer version ${app.current_offer.offer_version}` : 'Issue offer'}
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 480 }}>
        <TextField
          label="Offer terms version"
          value={terms}
          required
          slotProps={{ htmlInput: { maxLength: 60 } }}
          error={touched && terms.trim().length === 0}
          helperText="Must match the school's current offer terms version."
          onChange={(e) => setTerms(e.target.value)}
        />
        <TextField
          label="School-local deadline (date)"
          type="date"
          value={deadline}
          required
          slotProps={{ inputLabel: { shrink: true } }}
          error={touched && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)}
          helperText="A calendar date in the school's own timezone."
          onChange={(e) => setDeadline(e.target.value)}
        />
        <TextField
          label="Offer expires at"
          type="datetime-local"
          value={expiresLocal}
          required
          slotProps={{ inputLabel: { shrink: true } }}
          error={touched && !expiresValid}
          helperText={`Entered in your device timezone (${deviceZone()}); saved as an exact instant.`}
          onChange={(e) => setExpiresLocal(e.target.value)}
        />
        <Box>
          <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy} sx={admissionsTargetSx}>
            {intent.busy ? 'Saving…' : app.current_offer ? 'Supersede offer' : 'Issue offer'}
          </Button>
        </Box>
      </Stack>
      <MutationOutcome
        status={intent.status}
        error={intent.error}
        successText="Offer issued. Offered. Not enrolled. Enrolment is a separate step."
        onRetry={() => void intent.retry().then((r) => r && onSaved())}
        onDiscard={intent.discard}
      />
    </Box>
  );
}
