/**
 * Appeal filing and resolution (FR-011, BP-APPLICATION-APPEAL-001). An appeal is
 * not automatic admission or rejection; the original decision is never
 * rewritten. The accessible notice shows the current application and decision
 * versions. A conflicted reviewer is refused (403 REVIEWER_CONFLICTED).
 */
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  fileAdmissionsAppeal,
  resolveAdmissionsAppeal,
  type AdmissionsApplicationReadModel,
  type ResolveAppealBody,
} from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function AppealNotice({ app }: { app: AdmissionsApplicationReadModel }) {
  return (
    <Alert severity="info" role="note" aria-label="Appeal notice" sx={{ mb: 2 }} data-testid="admissions-appeal-notice">
      <Typography component="p">{ADMISSIONS_MESSAGES.appealNotAutomatic}</Typography>
      <Typography component="p">
        Current application version: {app.version}.{' '}
        {app.decision
          ? `Decision under appeal: ${app.decision.outcome}, decision version ${app.decision.decision_version}.`
          : 'No decision has been recorded, so there is nothing to appeal.'}
      </Typography>
    </Alert>
  );
}

export function AppealForms({
  app, organizationId, onSaved,
}: {
  app: AdmissionsApplicationReadModel;
  organizationId: string;
  onSaved: () => void;
}) {
  const decisionId = app.decision?.id ?? '';
  const [fileReason, setFileReason] = useState('');
  const [fileTouched, setFileTouched] = useState(false);
  const [appealId, setAppealId] = useState('');
  const [resolution, setResolution] = useState<ResolveAppealBody['resolution'] | ''>('');
  const [resolveReason, setResolveReason] = useState('');
  const [resolveTouched, setResolveTouched] = useState(false);

  const sendFile = useCallback(
    (intentId: string, body: { reason: string }) =>
      fileAdmissionsAppeal(decisionId, { ...body, intent_id: intentId, organization_id: organizationId }),
    [decisionId, organizationId],
  );
  const sendResolve = useCallback(
    (intentId: string, body: { appeal_id: string } & Omit<ResolveAppealBody, 'intent_id' | 'organization_id'>) =>
      resolveAdmissionsAppeal(body.appeal_id, {
        resolution: body.resolution, reason: body.reason, intent_id: intentId, organization_id: organizationId,
      }),
    [organizationId],
  );
  const filing = useAdmissionsIntent(sendFile);
  const resolving = useAdmissionsIntent(sendResolve);

  const submitFile = async () => {
    setFileTouched(true);
    if (!decisionId || fileReason.trim().length === 0) return;
    const filed = await filing.submit({ reason: fileReason.trim() });
    if (filed) {
      setAppealId(filed.id);
      onSaved();
    }
  };
  const submitResolve = async () => {
    setResolveTouched(true);
    if (!UUID.test(appealId.trim()) || !resolution || resolveReason.trim().length === 0) return;
    const resolved = await resolving.submit({
      appeal_id: appealId.trim(), resolution, reason: resolveReason.trim(),
    });
    if (resolved) onSaved();
  };

  return (
    <Box component="section" aria-labelledby="admissions-appeal-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-appeal-heading" variant="h5" component="h2" gutterBottom>Appeal</Typography>
      <AppealNotice app={app} />
      {decisionId ? (
        <Stack spacing={2} sx={{ maxWidth: 560, mb: 3 }}>
          <Typography variant="h6" component="h3">File an appeal</Typography>
          <TextField
            label="Grounds for appeal"
            value={fileReason}
            required
            multiline
            minRows={2}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            error={fileTouched && fileReason.trim().length === 0}
            helperText={fileTouched && fileReason.trim().length === 0 ? ADMISSIONS_MESSAGES.reasonRequired : 'Required.'}
            onChange={(e) => setFileReason(e.target.value)}
          />
          <Box>
            <Button variant="contained" onClick={() => { void submitFile(); }} disabled={filing.busy} sx={admissionsTargetSx}>
              {filing.busy ? 'Saving…' : 'File appeal'}
            </Button>
          </Box>
          <MutationOutcome
            status={filing.status}
            error={filing.error}
            successText={filing.result ? `Appeal filed (${filing.result.appeal_state}). The decision is unchanged.` : 'Appeal filed.'}
            onRetry={() => void filing.retry()}
            onDiscard={filing.discard}
          />
        </Stack>
      ) : null}
      <Stack spacing={2} sx={{ maxWidth: 560 }}>
        <Typography variant="h6" component="h3">Resolve an appeal (independent reviewer)</Typography>
        <TextField
          label="Appeal ID"
          value={appealId}
          required
          error={resolveTouched && !UUID.test(appealId.trim())}
          helperText="The identifier of the appeal being resolved."
          onChange={(e) => setAppealId(e.target.value)}
        />
        <FormControl required error={resolveTouched && !resolution}>
          <FormLabel id="admissions-appeal-resolution">Resolution</FormLabel>
          <RadioGroup
            aria-labelledby="admissions-appeal-resolution"
            value={resolution}
            onChange={(e) => setResolution(e.target.value as ResolveAppealBody['resolution'])}
          >
            <FormControlLabel value="CONFIRMED" control={<Radio />} label="Confirm the original decision" />
            <FormControlLabel value="REFERRED" control={<Radio />} label="Refer for a new, separate decision" />
          </RadioGroup>
        </FormControl>
        <TextField
          label="Reason for resolution"
          value={resolveReason}
          required
          multiline
          minRows={2}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          error={resolveTouched && resolveReason.trim().length === 0}
          helperText={resolveTouched && resolveReason.trim().length === 0 ? ADMISSIONS_MESSAGES.reasonRequired : 'Required.'}
          onChange={(e) => setResolveReason(e.target.value)}
        />
        <Box>
          <Button variant="contained" onClick={() => { void submitResolve(); }} disabled={resolving.busy} sx={admissionsTargetSx}>
            {resolving.busy ? 'Saving…' : 'Resolve appeal'}
          </Button>
        </Box>
        <MutationOutcome
          status={resolving.status}
          error={resolving.error}
          successText={resolving.result ? `Appeal resolved: ${resolving.result.resolution}. No one was admitted or rejected by this step.` : 'Appeal resolved.'}
          onRetry={() => void resolving.retry()}
          onDiscard={resolving.discard}
        />
      </Stack>
    </Box>
  );
}
