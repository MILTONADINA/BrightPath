/**
 * Record an in-kind (goods) or engagement (service) offer (US-44.1, US-44.2).
 *
 * One family selector; no amount, currency, tax or receipt field exists here
 * (FR-005, FR-009): money is never offered, it is only linked from a finance
 * settlement. The record is created OFFERED and is not settlement, custody or
 * a completed service. A 422 ambiguous-family refusal and a 409 stale
 * relationship refusal are shown inline; nothing is written for either.
 */
import { useCallback, useState } from 'react';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOfferAlumniContribution } from '@/hooks/queries/useAlumniContributions';
import type { ContributionOfferInput } from '@/lib/api/alumni-contributions';
import { ContributionDialogShell } from './ContributionDialogShell';
import { TARGET_SX } from './ContributionDialogShell.helpers';
import { ContributionDialogFeedback } from './ContributionDialogFeedback';
import { useContributionSubmit } from './useContributionSubmit';

type OfferFamily = 'in_kind' | 'engagement';
type OfferBody = Omit<ContributionOfferInput, 'intent_id'>;

const DESCRIPTION_MAX = 2000;

export interface OfferContributionDialogProps {
  open: boolean;
  alumniId: string;
  alumniName: string;
  /** Current principal-to-alumnus relationship version (FR-003). */
  relationshipVersionId: string;
  onClose: () => void;
  onExited?: () => void;
  onDone: (announcement: string) => void;
}

export function OfferContributionDialog(props: OfferContributionDialogProps) {
  const { open, alumniId, alumniName, relationshipVersionId, onClose, onExited, onDone } = props;
  const [family, setFamily] = useState<OfferFamily | ''>('');
  const [description, setDescription] = useState('');
  // TODO(open-question): the spec names in-kind/engagement aggregates but no
  // operation creates one, so a new offer references a client-generated
  // aggregate id (kept for this dialog session so a replay is identical).
  const [aggregateId] = useState(() => crypto.randomUUID());
  const offer = useOfferAlumniContribution();

  const send = useCallback(
    (body: OfferBody & { intent_id: string }) => offer.mutateAsync({ alumniId, input: body }),
    [alumniId, offer],
  );
  const handleSuccess = useCallback(() => {
    onDone(`Offer recorded for ${alumniName} as Offered. It is not counted as money, custody or completed service.`);
    onClose();
  }, [alumniName, onClose, onDone]);
  const flow = useContributionSubmit<OfferBody, unknown>(send, handleSuccess);

  const trimmed = description.trim();
  const canSubmit =
    family !== '' && trimmed.length > 0 && trimmed.length <= DESCRIPTION_MAX && flow.online;
  const locked = flow.phase === 'indeterminate' || flow.phase === 'submitting';

  const submit = () => {
    if (family === '') return;
    void flow.submit({
      family,
      relationship_version_id: relationshipVersionId,
      ...(family === 'in_kind'
        ? { in_kind_aggregate_id: aggregateId }
        : { engagement_aggregate_id: aggregateId }),
      description: trimmed,
    });
  };

  return (
    <ContributionDialogShell
      open={open}
      title={`Record an offer from ${alumniName}`}
      titleId="contribution-offer-title"
      onClose={onClose}
      onExited={onExited}
      online={flow.online}
      primary={
        flow.phase === 'indeterminate' ? undefined : (
          <Button variant="contained" onClick={submit} disabled={!canSubmit || locked} sx={TARGET_SX}>
            {flow.phase === 'submitting' ? 'Recording…' : 'Record offer'}
          </Button>
        )
      }
    >
      <Typography variant="body2" color="text.secondary">
        An offer records only what was promised. It is not money received, goods in custody or a completed
        service. Money is counted only from a finance settlement.
      </Typography>
      <FormControl disabled={locked}>
        <FormLabel id="contribution-offer-family">What is being offered?</FormLabel>
        <RadioGroup
          aria-labelledby="contribution-offer-family"
          value={family}
          onChange={(event) => setFamily(event.target.value as OfferFamily)}
        >
          <FormControlLabel value="in_kind" control={<Radio />} label="Goods" sx={TARGET_SX} />
          <FormControlLabel value="engagement" control={<Radio />} label="Service" sx={TARGET_SX} />
        </RadioGroup>
      </FormControl>
      <TextField
        label="Description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        multiline
        minRows={3}
        required
        disabled={locked}
        slotProps={{ htmlInput: { maxLength: DESCRIPTION_MAX } }}
        helperText={`${trimmed.length}/${DESCRIPTION_MAX}`}
      />
      <ContributionDialogFeedback
        failure={flow.failure}
        indeterminate={flow.phase === 'indeterminate'}
        onReconcile={() => void flow.reconcile()}
        reconciling={flow.phase === 'submitting'}
      />
    </ContributionDialogShell>
  );
}
