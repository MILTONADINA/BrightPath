/**
 * Staff-recorded offer response (FR-007, BP-OFFER-RESPOND-001), only under the
 * school's configured respondent authority: the server derives the respondent
 * identity and authority basis from the principal and refuses anyone else. The
 * response binds to the offer version shown, so a superseded offer is never
 * accepted by mistake. A response never creates membership, payment or guardian
 * authority.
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
import Typography from '@mui/material/Typography';
import {
  respondAdmissionsOffer,
  type AdmissionsApplicationReadModel,
  type RespondOfferBody,
} from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { isAuthorityRefusal } from './admissions-errors';
import { MutationOutcome } from './AdmissionsStatus';
import { admissionsTargetSx } from './AdmissionsStatus.helpers';
import { useAdmissionsIntent } from './useAdmissionsIntent';

type Kind = RespondOfferBody['response'];
const LABELS: Record<Kind, string> = {
  ACCEPTED: 'Accepted (not enrolment)',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
};

export function RecordResponseForm({
  app, organizationId, onSaved,
}: {
  app: AdmissionsApplicationReadModel;
  organizationId: string;
  onSaved: () => void;
}) {
  const offer = app.current_offer;
  const [response, setResponse] = useState<Kind | ''>('');
  const [touched, setTouched] = useState(false);
  const send = useCallback(
    (intentId: string, body: Omit<RespondOfferBody, 'intent_id' | 'organization_id'>) =>
      respondAdmissionsOffer(offer?.id ?? '', { ...body, intent_id: intentId, organization_id: organizationId }),
    [offer?.id, organizationId],
  );
  const intent = useAdmissionsIntent(send);

  if (!offer || offer.offer_state !== 'ISSUED') {
    return <Typography sx={{ mb: 3 }}>A response can be recorded only for a current issued offer.</Typography>;
  }
  if (app.offer_response && app.offer_response.offer_id === offer.id) {
    return <Typography sx={{ mb: 3 }}>A response is already recorded for this offer.</Typography>;
  }

  const submit = async () => {
    setTouched(true);
    if (!response) return;
    const saved = await intent.submit({ response, offer_version: offer.offer_version });
    if (saved) onSaved();
  };
  const override = intent.error && isAuthorityRefusal(intent.error) ? ADMISSIONS_MESSAGES.respondentNotAuthorized : null;

  return (
    <Box component="section" aria-labelledby="admissions-response-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-response-heading" variant="h6" component="h3" gutterBottom>
        Record the applicant's response to offer version {offer.offer_version}
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>{ADMISSIONS_MESSAGES.responseAuthority}</Alert>
      <FormControl required error={touched && !response} sx={{ mb: 2 }}>
        <FormLabel id="admissions-response-kind">Response</FormLabel>
        <RadioGroup
          aria-labelledby="admissions-response-kind"
          value={response}
          onChange={(e) => setResponse(e.target.value as Kind)}
        >
          {(Object.keys(LABELS) as Kind[]).map((k) => (
            <FormControlLabel key={k} value={k} control={<Radio />} label={LABELS[k]} />
          ))}
        </RadioGroup>
      </FormControl>
      <Box>
        <Button variant="contained" onClick={() => { void submit(); }} disabled={intent.busy} sx={admissionsTargetSx}>
          {intent.busy ? 'Saving…' : 'Record response'}
        </Button>
      </Box>
      <MutationOutcome
        status={intent.status}
        error={intent.error}
        overrideMessage={override}
        successText={
          intent.result
            ? `Response recorded: ${intent.result.response}. Capacity: ${intent.result.capacity_outcome}. Not enrolled.`
            : 'Response recorded.'
        }
        onRetry={() => void intent.retry().then((r) => r && onSaved())}
        onDiscard={intent.discard}
      />
    </Box>
  );
}
