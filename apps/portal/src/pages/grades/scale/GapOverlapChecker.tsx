/**
 * FR-003 / FR-004 / US-90.2: live Gap/overlap checker. Shows a number line of
 * the declared input range with unmapped (gap) and doubly mapped (overlap)
 * ranges, the first failing input, and a table equivalent (WCAG 2.2 AA: the
 * number line is decorative; the tables carry the same facts as text). Every
 * band endpoint is probed immediately below, on and above. This is a preview;
 * the backend activation refusal is authoritative.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { EndpointProbe, ScaleCheck, ScaleDraft } from './scaleIntervals';

interface GapOverlapCheckerProps {
  draft: ScaleDraft;
  check: ScaleCheck;
  probes: EndpointProbe[];
}

function position(value: string, min: number, max: number): number {
  const span = max - min;
  if (span <= 0) return 0;
  return Math.min(100, Math.max(0, ((Number(value) - min) / span) * 100));
}

function NumberLine({ draft, check }: { draft: ScaleDraft; check: ScaleCheck }) {
  const min = Number(draft.domain_min);
  const max = Number(draft.domain_max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;
  const problems = check.status === 'failing' ? check.problems : [];
  return (
    <Box aria-hidden="true" sx={{ position: 'relative', height: 44, mt: 1, mb: 3 }}>
      <Box sx={{ position: 'absolute', top: 18, left: 0, right: 0, height: 8, bgcolor: 'grey.300', borderRadius: 1 }} />
      {draft.bands.map((band, i) => {
        const left = position(band.lower, min, max);
        const right = position(band.upper, min, max);
        return (
          <Box key={`band-${i}`} title={band.label}
            sx={{ position: 'absolute', top: 18, height: 8, left: `${left}%`, width: `${Math.max(right - left, 0.5)}%`, bgcolor: 'success.light', opacity: 0.8 }} />
        );
      })}
      {problems.map((problem, i) => {
        const left = position(problem.firstInput, min, max);
        const right = position(problem.lastInput, min, max);
        return (
          <Box key={`problem-${i}`}
            sx={{ position: 'absolute', top: 12, height: 20, left: `${left}%`, width: `${Math.max(right - left, 0.6)}%`,
              bgcolor: problem.kind === 'gap' ? 'error.main' : 'warning.main', borderRadius: 0.5 }} />
        );
      })}
      <Typography variant="caption" sx={{ position: 'absolute', top: 30, left: 0 }}>{draft.domain_min}</Typography>
      <Typography variant="caption" sx={{ position: 'absolute', top: 30, right: 0 }}>{draft.domain_max}</Typography>
    </Box>
  );
}

const probeResult = (labels: string[]) =>
  labels.length === 1 ? labels[0] : labels.length === 0 ? 'Gap: no band' : `Overlap: ${labels.join(', ')}`;

export function GapOverlapChecker({ draft, check, probes }: GapOverlapCheckerProps) {
  return (
    <Box component="section" aria-labelledby="gap-overlap-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="gap-overlap-heading" variant="h6" component="h3">Gap/overlap checker</Typography>
      <Box aria-live="polite">
        {check.status === 'not_configured' && <Alert severity="info">No scale configured yet. Add bands to check them.</Alert>}
        {check.status === 'invalid' && <Alert severity="warning">{check.message}</Alert>}
        {check.status === 'ok' && (
          <Alert severity="success">
            Every one of the {check.gridPoints} representable inputs maps to exactly one band.
          </Alert>
        )}
        {check.status === 'failing' && (
          <Alert severity="error">
            <AlertTitle>{check.firstKind === 'gap' ? 'Gap found' : 'Overlap found'}</AlertTitle>
            First failing input: <strong>{check.firstFailingInput} {draft.input_unit}</strong>. This scale cannot be activated.
          </Alert>
        )}
      </Box>
      <NumberLine draft={draft} check={check} />
      {check.status === 'failing' && (
        <Table size="small" aria-label="Unmapped and overlapping input ranges">
          <TableHead>
            <TableRow>
              <TableCell>Problem</TableCell>
              <TableCell>From input</TableCell>
              <TableCell>To input</TableCell>
              <TableCell>Bands</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {check.problems.map((problem, i) => (
              <TableRow key={i}>
                <TableCell>{problem.kind === 'gap' ? 'Gap (unmapped)' : 'Overlap'}</TableCell>
                <TableCell>{problem.firstInput}</TableCell>
                <TableCell>{problem.lastInput}</TableCell>
                <TableCell>{problem.labels.length ? problem.labels.join(', ') : 'none'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {probes.length > 0 && (
        <Table size="small" aria-label="Endpoint checks below, on and above every band endpoint">
          <TableHead>
            <TableRow>
              <TableCell>Endpoint</TableCell>
              <TableCell>Position</TableCell>
              <TableCell>Input</TableCell>
              <TableCell>After declared rounding</TableCell>
              <TableCell>Band</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {probes.map((probe, i) => (
              <TableRow key={i}>
                <TableCell>{probe.endpoint}</TableCell>
                <TableCell>{probe.position}</TableCell>
                <TableCell>{probe.input}</TableCell>
                <TableCell>{probe.rounded}</TableCell>
                <TableCell sx={{ color: probe.labels.length === 1 ? 'text.primary' : 'error.main' }}>{probeResult(probe.labels)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}
