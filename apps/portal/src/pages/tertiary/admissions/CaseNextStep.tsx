/**
 * b0101: the step after the decision, on the case page: answer the offer, then
 * enrol. Each control asks for the stored duty its own route asks for; the
 * server authorizes.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { MIN_REFRESH_MS, admissionsKeys, fetchOffer, httpStatus, isDenied } from './admissions-api';
import { LoadingRows, RetryError } from './AdmissionStates';
import { fetchCase } from './case-step-api';
import { EnrolApplicantForm } from './EnrolApplicantForm';
import { OfferAnswerForm } from './OfferAnswerForm';

const ANSWER_DUTY = 'tertiary.offer.respond';
const ENROL_DUTY = 'tertiary.enrolment.create';

interface Props {
  organizationId: string;
  caseId: string;
  onEnrolled: (enrolmentId: string) => void;
}

export function CaseNextStep(props: Props) {
  const projection = useCapabilityProjection();
  if (projection.status !== 'ready') return null;
  const answers = projection.admitted.has(ANSWER_DUTY);
  const enrols = projection.admitted.has(ENROL_DUTY);
  if (!answers && !enrols) return null;
  // Keyed: nothing typed or kept for one school or case carries to another.
  return (
    <NextStep
      key={`${props.organizationId}:${props.caseId}`}
      {...props}
      answers={answers}
      enrols={enrols}
    />
  );
}

function NextStep({
  organizationId,
  caseId,
  onEnrolled,
  answers,
  enrols,
}: Props & { answers: boolean; enrols: boolean }) {
  const offer = useQuery({
    queryKey: admissionsKeys.offer(organizationId, caseId),
    queryFn: () => fetchOffer(organizationId, caseId),
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const status = offer.data?.case_status;
  const open =
    status === 'OFFERED'
      ? answers && !offer.data?.expired
      : enrols && status === 'OFFER_ACCEPTED';
  const row = useQuery({
    queryKey: [...admissionsKeys.all, 'case', organizationId, caseId, status],
    queryFn: () => fetchCase(organizationId, caseId),
    enabled: open,
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });

  // No offer yet: the decision step on this page comes first.
  if (offer.isError && (httpStatus(offer.error) === 404 || isDenied(offer.error))) return null;

  let body;
  if (offer.isLoading || row.isLoading) {
    body = <LoadingRows label="Loading next step" />;
  } else if (offer.isError || row.isError) {
    body = (
      <RetryError
        message="The next step could not be loaded."
        onRetry={() => void (offer.isError ? offer.refetch() : row.refetch())}
      />
    );
  } else if (status === 'OFFERED' && offer.data?.expired) {
    body = <Alert severity="info">The offer has expired. A new decision is needed.</Alert>;
  } else if (status === 'OFFER_DECLINED') {
    body = <Alert severity="info">The offer was declined.</Alert>;
  } else if (!open) {
    return null;
  } else if (!row.data) {
    return null;
  } else if (status === 'OFFERED') {
    body = (
      <OfferAnswerForm
        organizationId={organizationId}
        decisionId={offer.data!.current.decision_id}
        offerVersion={offer.data!.current.offer_version}
        applicantRef={row.data.applicant_ref}
      />
    );
  } else if (row.data.enrolment_id) {
    body = <Alert severity="success">The applicant is enrolled.</Alert>;
  } else {
    body = (
      <EnrolApplicantForm
        organizationId={organizationId}
        caseId={caseId}
        applicantRef={row.data.applicant_ref}
        onEnrolled={onEnrolled}
      />
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        Next step
      </Typography>
      {body}
    </Paper>
  );
}
