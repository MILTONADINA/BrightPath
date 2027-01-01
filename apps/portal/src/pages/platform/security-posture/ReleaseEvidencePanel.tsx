/**
 * Feature 80 posture view, US-80.4: latest scan, provenance, SBOM, header and
 * deployment-verification evidence for one surface's newest artifact
 * (GET /security/release-evidence), with its artifact digest, tree hash and
 * catalogue digest. Missing evidence (SECURITY.EVIDENCE.MISSING), an
 * incomplete summary, a failing or zero-population kind and an unverified
 * digest each render as a failure, never as a pass. One surface is read at a
 * time so the operator throttle is not exhausted.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { EvidenceStepUp } from './EvidenceStepUp';
import {
  CODES,
  SURFACES,
  asPostureError,
  fetchReleaseEvidence,
  type ReleaseEvidence,
  type Surface,
} from './security-posture-api';
import { COPY, evidenceRows, evidenceVerdict, formatDate } from './security-posture-model';
import { Mono, PanelSkeleton, PostureErrorAlert, StatusChip } from './SecurityPostureParts';

const releaseEvidenceKey = (surface: Surface) => ['security-posture', 'release-evidence', surface] as const;

function EvidenceMissing() {
  return (
    <Alert severity="error">
      <AlertTitle>{COPY.evidenceEmpty}</AlertTitle>
      {COPY.evidenceBlocked}
    </Alert>
  );
}

function EvidenceSummary({ evidence }: { evidence: ReleaseEvidence }) {
  if (evidence.evidence.length === 0) return <EvidenceMissing />;
  const verdict = evidenceVerdict(evidence);
  return (
    <Stack spacing={2}>
      <Alert severity={verdict.tone === 'pass' ? 'success' : 'error'}>{verdict.text}</Alert>
      <Table size="small" aria-label={COPY.tables.artifactIdentity}>
        <TableBody>
          <TableRow>
            <TableCell component="th" scope="row">
              {COPY.columns.verifiedDigest}
            </TableCell>
            <TableCell>
              {evidence.verified_artifact_digest ? (
                <Mono>{evidence.verified_artifact_digest}</Mono>
              ) : (
                <StatusChip tone="fail" label={COPY.notVerified} />
              )}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">
              {COPY.columns.treeHash}
            </TableCell>
            <TableCell>
              <Mono>{evidence.tree_hash}</Mono>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">
              {COPY.columns.catalogueDigest}
            </TableCell>
            <TableCell>
              <Mono>{evidence.catalogue_digest}</Mono>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <TableContainer>
        <Table size="small" aria-label={COPY.tables.evidenceByKind}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{COPY.columns.evidence}</TableCell>
              <TableCell scope="col">{COPY.columns.result}</TableCell>
              <TableCell scope="col">{COPY.columns.population}</TableCell>
              <TableCell scope="col">{COPY.columns.captured}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {evidenceRows(evidence).map((row) => (
              <TableRow key={row.kind}>
                <TableCell component="th" scope="row">
                  {row.kind}
                </TableCell>
                <TableCell>
                  <StatusChip tone={row.tone} label={row.label} />
                </TableCell>
                <TableCell>{row.item ? row.item.population_count : '—'}</TableCell>
                <TableCell>{formatDate(row.item?.captured_at ?? null)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}

export function ReleaseEvidencePanel() {
  const [surface, setSurface] = useState<Surface>('backend');
  const query = useQuery({
    queryKey: releaseEvidenceKey(surface),
    queryFn: () => fetchReleaseEvidence(surface),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const error = asPostureError(query.error);

  let body;
  if (query.isPending) body = <PanelSkeleton label={COPY.loadingEvidence} />;
  else if (error?.code === CODES.evidenceMissing) body = <EvidenceMissing />;
  else if (error?.code === CODES.stepUpRequired) body = <EvidenceStepUp onConfirmed={() => void query.refetch()} />;
  else if (error?.code === CODES.capabilityDenied) body = <Alert severity="warning">{COPY.deniedBody}</Alert>;
  else if (query.isError) body = <PostureErrorAlert error={query.error} onRetry={() => void query.refetch()} />;
  else body = <EvidenceSummary evidence={query.data} />;

  return (
    <Paper component="section" aria-labelledby="posture-evidence-heading" variant="outlined" sx={{ p: 2 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Typography id="posture-evidence-heading" component="h2" variant="h6">
          {COPY.evidenceTitle}
        </Typography>
        <TextField
          select
          size="small"
          label={COPY.evidenceSurface}
          value={surface}
          onChange={(e) => setSurface(e.target.value as Surface)}
          sx={{ minWidth: 180 }}
        >
          {SURFACES.map((s) => (
            <MenuItem key={s} value={s}>
              {COPY.surfaces[s]}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {body}
    </Paper>
  );
}
