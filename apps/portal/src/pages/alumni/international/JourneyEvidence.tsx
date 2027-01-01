/**
 * Journey evidence (reviewer) — feature 49, FR-007 / FR-013 / US-49.4.
 *
 * Lists the alumni journeys recorded for this school with their admission,
 * declared and effective mode (connected-only vs a bounded signed cached
 * projection) and, for the page, whether each provider/surface claim is
 * supported by evidence records. The portal being responsive is never shown
 * as mobile evidence; every claim follows the server's evaluation, and the
 * mobile-readiness claim is never displayed as met.
 *
 * Online only: nothing is stored on the device (gcTime 0, no persistence).
 */
import { useState, type ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyAlumniInternationalError,
  listAlumniJourneys,
  type AlumniClaimDecision,
  type AlumniJourneyPage,
} from '@/lib/api/alumni-international';
import { InternationalStatePanel } from './InternationalStatePanel';
import { JourneyRecords } from './JourneyRecords';
import { failureViewState, useAlumniOrganizationId } from './international-scope';
import { CLAIM_LABEL, claimReasonLabel, EVIDENCE_CLAIMS, modeLabel } from './international-labels';

const PAGE_SIZE = 25;
const TARGET = { minHeight: 44, minWidth: 44 };

function ClaimStatusChip({ decision }: { decision: AlumniClaimDecision }) {
  // A readiness claim is never displayed as met on this page (FR-007).
  const supported = decision.supported && decision.claim !== 'MOBILE_READY';
  return (
    <Chip
      size="small"
      variant="outlined"
      color={supported ? 'success' : 'default'}
      label={supported ? 'Evidenced' : 'Not evidenced'}
    />
  );
}

function ClaimsTable({ claims }: { claims: AlumniClaimDecision[] }) {
  const ordered = [
    ...EVIDENCE_CLAIMS.map((c) => claims.find((d) => d.claim === c)).filter(
      (d): d is AlumniClaimDecision => !!d
    ),
    ...claims.filter((d) => !EVIDENCE_CLAIMS.includes(d.claim)),
  ];
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Provider and surface evidence status">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Claim</TableCell>
            <TableCell scope="col">Status</TableCell>
            <TableCell scope="col">Why</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {ordered.map((d) => (
            <TableRow key={d.claim} data-testid={`claim-${d.claim}`}>
              <TableCell component="th" scope="row">
                {CLAIM_LABEL[d.claim] ?? d.claim}
              </TableCell>
              <TableCell>
                <ClaimStatusChip decision={d} />
              </TableCell>
              <TableCell>
                {d.reasons.length === 0 ? (
                  'Evidence records present'
                ) : (
                  <Box component="ul" sx={{ m: 0, pl: 2 }}>
                    {d.reasons.map((r) => (
                      <li key={r}>{claimReasonLabel(r)}</li>
                    ))}
                  </Box>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function JourneysTable({ page }: { page: AlumniJourneyPage }) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Alumni journeys">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Journey</TableCell>
            <TableCell scope="col">Surface</TableCell>
            <TableCell scope="col">Admitted in profile</TableCell>
            <TableCell scope="col">Declared mode</TableCell>
            <TableCell scope="col">Effective mode</TableCell>
            <TableCell scope="col">Provider evidence</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {page.data.map((j) => (
            <TableRow key={j.id} data-testid={`journey-${j.id}`}>
              <TableCell component="th" scope="row">
                {j.journey}
              </TableCell>
              <TableCell>{j.surface}</TableCell>
              <TableCell>{j.admitted_in_profile ?? 'Not admitted'}</TableCell>
              <TableCell>{modeLabel(j.declared_mode)}</TableCell>
              <TableCell>
                {modeLabel(j.effective_mode)}
                {j.declared_mode !== j.effective_mode && (
                  <Typography variant="caption" display="block" color="text.secondary">
                    Cache not admissible (unsigned, unbounded or over 24 hours), so connected only
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                {j.provider_evidence_count > 0
                  ? `${j.provider_evidence_count} record(s)`
                  : 'None recorded'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default function JourneyEvidence() {
  const organizationId = useAlumniOrganizationId();
  const isOnline = useOnlineStatus();
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors[cursors.length - 1];

  const query = useQuery({
    queryKey: ['alumni-journey-evidence', organizationId, after ?? null],
    queryFn: () =>
      listAlumniJourneys({ organization_id: organizationId as string, limit: PAGE_SIZE, after }),
    enabled: isOnline && !!organizationId,
    retry: false,
    gcTime: 0,
  });

  let body: ReactElement;
  if (!isOnline) body = <InternationalStatePanel state="offline" subject="journey evidence" />;
  else if (!organizationId)
    body = <InternationalStatePanel state="denied" subject="journey evidence" />;
  else if (query.isLoading)
    body = <InternationalStatePanel state="loading" subject="journey evidence" />;
  else if (query.error) {
    const state = failureViewState(classifyAlumniInternationalError(query.error));
    body = (
      <InternationalStatePanel
        state={state}
        subject="journey evidence"
        onRetry={() => void query.refetch()}
      />
    );
  } else if (!query.data || (query.data.data.length === 0 && cursors.length === 0)) {
    body = (
      <>
        <InternationalStatePanel state="empty" subject="journey evidence" />
        {query.data && query.data.claims_on_page.length > 0 && (
          <ClaimsTable claims={query.data.claims_on_page} />
        )}
      </>
    );
  } else {
    const page = query.data;
    body = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <section aria-labelledby="journeys-heading">
          <Typography id="journeys-heading" variant="h6" component="h2" gutterBottom>
            Journeys
          </Typography>
          <JourneysTable page={page} />
        </section>
        <section aria-labelledby="claims-heading">
          <Typography id="claims-heading" variant="h6" component="h2" gutterBottom>
            Provider and surface evidence (this page of journeys)
          </Typography>
          <ClaimsTable claims={page.claims_on_page} />
        </section>
        <Box component="nav" aria-label="Journey pages" sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            disabled={cursors.length === 0}
            onClick={() => setCursors((c) => c.slice(0, -1))}
            sx={TARGET}
          >
            Previous page
          </Button>
          <Button
            variant="outlined"
            disabled={!page.next_cursor}
            onClick={() =>
              page.next_cursor && setCursors((c) => [...c, page.next_cursor as string])
            }
            sx={TARGET}
          >
            Next page
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h4" component="h1">
          Alumni journey evidence
        </Typography>
        <Typography color="text.secondary">
          Reviewer view. A claim is supported only by evidence records for an admitted journey.
        </Typography>
      </Box>
      <Alert severity="info" data-testid="responsive-not-evidence">
        The portal adapting to small screens is not evidence for any native, PWA, M-Pesa, SMS or
        WhatsApp claim. Each needs its own admitted journey and provider, consent, privacy and
        recovery evidence.
      </Alert>
      {body}
      {isOnline && organizationId && (
        <JourneyRecords key={organizationId} school={organizationId} />
      )}
    </Box>
  );
}
