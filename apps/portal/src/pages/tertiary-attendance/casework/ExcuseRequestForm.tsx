/**
 * US-86.3 excuse request (recorded by staff for a learner or representative).
 * Only the approved minimum reason category is required; health evidence is a
 * reference that the backend stores quarantined, granting nothing until it is
 * cleared.
 */
import { useState, type FormEvent } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { caseworkApi, type CaseworkExcuseOutcome } from '@/lib/api/tertiary-attendance-casework-api';
import { CaseworkError } from './CaseworkStates';
import { isUuid, useCaseworkAction, useCaseworkIntent } from './CaseworkStates.helpers';
import { t } from './casework-messages';

const MAX_HEALTH_REFS = 5;

export function ExcuseRequestForm({ onRequested }: { onRequested: (o: CaseworkExcuseOutcome) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkExcuseOutcome>();
  const [sessionId, setSessionId] = useState('');
  const [learnerId, setLearnerId] = useState('');
  const [policyRuleId, setPolicyRuleId] = useState('');
  const [reasonCategory, setReasonCategory] = useState('');
  const [minimumEvidence, setMinimumEvidence] = useState('');
  const [healthRefs, setHealthRefs] = useState('');

  const refs = healthRefs.split('\n').map((r) => r.trim()).filter(Boolean);
  const valid =
    isUuid(sessionId) && isUuid(learnerId) && isUuid(policyRuleId) &&
    reasonCategory.trim().length > 0 && reasonCategory.length <= 100 &&
    minimumEvidence.length <= 500 && refs.length <= MAX_HEALTH_REFS && refs.every((r) => r.length <= 500);

  const edit = (setter: (v: string) => void) => (v: string) => { intent.renew(); setter(v); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() =>
      caseworkApi.requestExcuse(intent.current(), {
        session_id: sessionId.trim(),
        learner_id: learnerId.trim(),
        policy_rule_id: policyRuleId.trim(),
        reason_category: reasonCategory.trim(),
        ...(minimumEvidence.trim() ? { minimum_evidence: minimumEvidence.trim() } : {}),
        ...(refs.length ? { health_evidence_refs: refs } : {}),
      }),
    );
    if (result) {
      intent.renew();
      onRequested(result);
    }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('excuse.request')}>
      <Stack spacing={1.5}>
        <TextField label="Session reference" required value={sessionId} onChange={(e) => edit(setSessionId)(e.target.value)} />
        <TextField label="Learner reference" required value={learnerId} onChange={(e) => edit(setLearnerId)(e.target.value)} />
        <TextField label="Approved excuse policy version" required value={policyRuleId} onChange={(e) => edit(setPolicyRuleId)(e.target.value)} />
        <TextField label="Reason category" required value={reasonCategory} inputProps={{ maxLength: 100 }}
          helperText="Use a category from your institution's approved policy. Do not enter health details here."
          onChange={(e) => edit(setReasonCategory)(e.target.value)} />
        <TextField label="Supporting note (optional, no health details)" value={minimumEvidence} inputProps={{ maxLength: 500 }}
          onChange={(e) => edit(setMinimumEvidence)(e.target.value)} />
        <TextField label="Restricted health evidence references (optional, one per line, up to 5)" multiline minRows={2}
          value={healthRefs} error={refs.length > MAX_HEALTH_REFS}
          helperText="These stay quarantined until checked and grant nothing until cleared. Only the authorised reviewer can see them."
          onChange={(e) => edit(setHealthRefs)(e.target.value)} />
        <Typography variant="body2" color="text.secondary">{t('excuse.outcome_only')}</Typography>
        {action.error && <CaseworkError error={action.error} />}
        <Box>
          <Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>
            {t('excuse.request')}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
