/**
 * Reviewer packet (feature 84, FR-002, FR-003, US-84.2). Shows only the
 * fields the server's allowlist returns, the exact criteria version, and the
 * decision form; a conflict banner replaces the evidence and blocks the form.
 * Also hosts the offer / waitlist panel and the read-only admission number.
 */
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  MIN_REFRESH_MS,
  admissionsKeys,
  fetchPacket,
  httpStatus,
  isDenied,
  type PacketEvidence,
} from './admissions-api';
import { AdmissionNumberField } from './AdmissionNumberField';
import { CaseNextStep } from './CaseNextStep';
import {
  AdmissionStatusChip,
  ConflictBadge,
  DeniedState,
  EmptyState,
  LoadingRows,
  RetryError,
} from './AdmissionStates';
import { DecisionForm } from './DecisionForm';
import { OfferWaitlistPanel } from './OfferWaitlistPanel';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FIELD_LABEL: Record<string, string> = {
  credential_type: 'Credential type',
  issuer: 'Issuer',
  awarded_year: 'Year awarded',
  result_summary: 'Result summary',
  verification_state: 'Verification',
};

function EvidenceItem({ item }: { item: PacketEvidence }) {
  const fields = Object.entries(item.fields);
  return (
    <Box component="li" sx={{ mb: 1.5 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {item.kind} ({item.evidence_id})
      </Typography>
      {fields.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No permitted fields.
        </Typography>
      ) : (
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 0.5 }}>
          {fields.map(([key, value]) => (
            <Box key={key} sx={{ display: 'contents' }}>
              <Typography component="dt" variant="body2" color="text.secondary">
                {FIELD_LABEL[key] ?? key}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {String(value)}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-all' }}>
        SHA-256 {item.sha256}
      </Typography>
    </Box>
  );
}

export default function ReviewerPacketPage() {
  const { caseId = '' } = useParams<{ caseId: string }>();
  const [search, setSearch] = useSearchParams();
  const enrolmentParam = search.get('enrolment');
  const enrolmentId = enrolmentParam && UUID.test(enrolmentParam) ? enrolmentParam : null;
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const validCase = UUID.test(caseId);

  const packet = useQuery({
    queryKey: admissionsKeys.packet(organizationId ?? '', caseId),
    enabled: Boolean(organizationId) && validCase,
    queryFn: () => fetchPacket(organizationId as string, caseId),
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: (count, error) => !isDenied(error) && httpStatus(error) !== 404 && count < 2,
  });

  if (!organizationId) {
    return <Alert severity="warning">No school is selected for this account.</Alert>;
  }
  if (!validCase) {
    return <EmptyState message="Application not found." />;
  }

  let packetBody;
  if (packet.isLoading) {
    packetBody = <LoadingRows label="Loading reviewer packet" />;
  } else if (packet.isError) {
    packetBody =
      httpStatus(packet.error) === 404 ? (
        <EmptyState message="Application not found." />
      ) : isDenied(packet.error) ? (
        <DeniedState message="You do not have access to reviewer packets." />
      ) : (
        <RetryError
          message="The reviewer packet could not be loaded."
          onRetry={() => void packet.refetch()}
        />
      );
  } else if (packet.data) {
    const data = packet.data;
    packetBody = (
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="h6" component="h2">
              Applicant {data.applicant_ref}
            </Typography>
            <AdmissionStatusChip family="case" value={data.status} />
            {data.reviewer_conflicted && <ConflictBadge />}
          </Stack>
          <Typography variant="body2" sx={{ mt: 1 }}>
            Criteria version: {data.criteria_version_id ?? 'No approved criteria'}
          </Typography>
          <Typography variant="body2">Application version: {data.version}</Typography>
          {data.reviewer_conflicted ? (
            <Alert severity="warning" role="alert" sx={{ mt: 2 }}>
              Evidence is hidden because you have a conflict of interest on this application.
            </Alert>
          ) : (
            <>
              <Typography variant="subtitle2" component="h3" sx={{ mt: 2 }}>
                Evidence (permitted fields only)
              </Typography>
              {data.evidence.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No evidence on file.
                </Typography>
              ) : (
                <Box component="ul" sx={{ pl: 2, m: 0 }}>
                  {data.evidence.map((item) => (
                    <EvidenceItem key={item.evidence_id} item={item} />
                  ))}
                </Box>
              )}
            </>
          )}
        </Paper>
        <DecisionForm key={`${data.id}-${data.version}`} organizationId={organizationId} packet={data} />
      </Stack>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Link component={RouterLink} to="/tertiary/admissions">
          Back to admissions queue
        </Link>
        <Typography variant="h4" component="h1" sx={{ mt: 1 }}>
          Reviewer packet
        </Typography>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' },
          alignItems: 'start',
        }}
      >
        <Box>{packetBody}</Box>
        <Box>
          <Stack spacing={3}>
            <OfferWaitlistPanel organizationId={organizationId} caseId={caseId} />
            <CaseNextStep
              organizationId={organizationId}
              caseId={caseId}
              onEnrolled={(id) => setSearch({ enrolment: id }, { replace: true })}
            />
            <Paper variant="outlined" sx={{ p: 2 }}>
              <AdmissionNumberField organizationId={organizationId} enrolmentId={enrolmentId} />
            </Paper>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
