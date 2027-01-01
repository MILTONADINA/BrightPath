import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { admissionsKeys } from './admissions-api';
import {
  answerOffer,
  savedNothing,
  stepFailureMessage,
  useContentIntent,
  type AnswerContent,
  type OfferAnswer,
} from './case-step-api';

interface Props {
  organizationId: string;
  decisionId: string;
  offerVersion: number;
  applicantRef: string;
}

export function OfferAnswerForm({ organizationId, decisionId, offerVersion, applicantRef }: Props) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const { intentFor, settle } = useContentIntent();
  const [answer, setAnswer] = useState<OfferAnswer | ''>('');
  const [failure, setFailure] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (content: AnswerContent) =>
      answerOffer(decisionId, content, intentFor({ decisionId, ...content })),
    // The id is kept after success: a second press is a replay, never a second write.
    onSuccess: () => {
      setFailure(null);
      void queryClient.invalidateQueries({ queryKey: admissionsKeys.all });
    },
    onError: (error, content) => {
      if (savedNothing(error)) settle({ decisionId, ...content });
      setFailure(stepFailureMessage(error));
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!answer || !online) return;
    save.mutate({
      organization_id: organizationId,
      response: answer,
      offer_version: offerVersion,
      applicant_ref: applicantRef,
    });
  };

  return (
    <Box component="form" onSubmit={submit} aria-label="Offer answer">
      <FormControl disabled={save.isPending}>
        <FormLabel id="offer-answer-label">Applicant's answer to the offer</FormLabel>
        <RadioGroup
          row
          aria-labelledby="offer-answer-label"
          value={answer}
          onChange={(e) => setAnswer(e.target.value as OfferAnswer)}
        >
          <FormControlLabel value="ACCEPT" control={<Radio />} label="Accept" />
          <FormControlLabel value="DECLINE" control={<Radio />} label="Decline" />
        </RadioGroup>
      </FormControl>
      {failure && (
        <Alert severity="error" role="alert" sx={{ mb: 1 }}>
          {failure}
        </Alert>
      )}
      <Box>
        <Button type="submit" variant="contained" disabled={!answer || !online || save.isPending}>
          Record answer
        </Button>
      </Box>
    </Box>
  );
}
