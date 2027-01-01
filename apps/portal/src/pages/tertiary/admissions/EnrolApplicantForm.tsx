import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { admissionsKeys } from './admissions-api';
import {
  enrolApplicant,
  savedNothing,
  stepFailureMessage,
  useContentIntent,
  type EnrolContent,
} from './case-step-api';

interface Props {
  organizationId: string;
  caseId: string;
  applicantRef: string;
  onEnrolled: (enrolmentId: string) => void;
}

export function EnrolApplicantForm({ organizationId, caseId, applicantRef, onEnrolled }: Props) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const { intentFor, settle } = useContentIntent();
  const [failure, setFailure] = useState<string | null>(null);
  // PROVISIONAL: the applicant reference is the learner reference; none is typed.
  const content: EnrolContent = {
    organization_id: organizationId,
    case_id: caseId,
    learner_ref: applicantRef,
  };

  const save = useMutation({
    mutationFn: () => enrolApplicant(content, intentFor(content)),
    // The id is kept after success: a second press is a replay, never a second write.
    onSuccess: (enrolment) => {
      setFailure(null);
      onEnrolled(enrolment.id);
      void queryClient.invalidateQueries({ queryKey: admissionsKeys.all });
    },
    onError: (error) => {
      if (savedNothing(error)) settle(content);
      setFailure(stepFailureMessage(error));
    },
  });

  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 1 }}>
        The offer is accepted. Enrolment is a separate step.
      </Typography>
      {failure && (
        <Alert severity="error" role="alert" sx={{ mb: 1 }}>
          {failure}
        </Alert>
      )}
      <Button variant="contained" disabled={!online || save.isPending} onClick={() => save.mutate()}>
        Enrol applicant
      </Button>
    </Box>
  );
}
