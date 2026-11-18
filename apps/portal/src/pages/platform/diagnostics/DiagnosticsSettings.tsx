/**
 * [View: Diagnostics settings (operator)] — feature 74 US-74.3 surface.
 * Shows provider, fields, sampling, region, retention, kill switch state and
 * the last admission result from POST /analytics/diagnostics/admission. The
 * route guard is presentation only (platform operator); the backend gates the
 * admission with a deny-by-default capability. No school-facing control.
 */
import { useState } from 'react';
import {
  Alert, AlertTitle, Box, Button, List, ListItem, Paper, Table, TableBody, TableCell, TableRow, TextField, Typography,
} from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { evaluateDiagnosticsAdmission, type DiagnosticsAdmission } from '@/lib/api/diagnostics-settings';
import { toExchangeProblem, type ExchangeProblem } from '@/lib/api/provider-data-exchange';
import { ExchangeLoading, ExchangeProblemAlert, OfflineBanner } from '@/pages/exchange/ExchangeStates';

const ENVIRONMENT = /^[a-z][a-z0-9-]{1,31}$/;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <TableRow>
      <TableCell component="th" scope="row">{label}</TableCell>
      <TableCell>{value}</TableCell>
    </TableRow>
  );
}

function AdmissionResult({ result }: { result: DiagnosticsAdmission }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
      <Typography variant="h6" component="h2">Environment {result.environment}</Typography>
      <Table size="small" aria-label="Diagnostics profile">
        <TableBody>
          <Row label="Provider" value={result.provider} />
          <Row label="Diagnostics" value={result.enabled ? 'Enabled in profile' : 'Disabled in profile'} />
          <Row label="Kill switch" value={result.kill_switch ? 'Engaged — nothing is sent' : 'Not engaged'} />
          <Row label="Fields sent" value={result.field_allowlist.length ? result.field_allowlist.join(', ') : 'None'} />
          <Row label="Sampling" value={`${Math.round(result.sampling * 100)}%`} />
          <Row label="Region" value={result.region ?? 'Not set'} />
          <Row label="Retention" value={result.retention_days === null ? 'Not set' : `${result.retention_days} days`} />
          <Row label="Last admission result" value={result.admitted ? 'Admitted (evidence only; does not enable sending)' : 'Not admitted'} />
        </TableBody>
      </Table>
      {result.missing.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Typography component="h3" variant="subtitle1">Missing checklist items</Typography>
          <List dense>{result.missing.map((m) => (<ListItem key={m} sx={{ display: 'list-item' }}>{m.replace(/_/g, ' ')}</ListItem>))}</List>
        </Box>
      )}
      {result.blockers.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Typography component="h3" variant="subtitle1">Blockers</Typography>
          <List dense>{result.blockers.map((b) => (<ListItem key={b} sx={{ display: 'list-item' }}>{b.replace(/_/g, ' ')}</ListItem>))}</List>
        </Box>
      )}
    </Paper>
  );
}

export default function DiagnosticsSettings() {
  const isOnline = useOnlineStatus();
  const [environment, setEnvironment] = useState('production');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ExchangeProblem | null>(null);
  const [result, setResult] = useState<DiagnosticsAdmission | null>(null);
  const valid = ENVIRONMENT.test(environment);

  async function evaluate() {
    if (!valid || !isOnline) return;
    setBusy(true);
    setProblem(null);
    try {
      setResult(await evaluateDiagnosticsAdmission(environment));
    } catch (error: unknown) {
      setResult(null);
      setProblem(toExchangeProblem(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box component="section" aria-labelledby="diagnostics-title" sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Typography id="diagnostics-title" variant="h4" component="h1" sx={{ mb: 1 }}>Diagnostics settings</Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        <AlertTitle>Operator only</AlertTitle>
        Crash diagnostics are off by default and separate from analytics. This page reads the profile; it never turns sending on.
      </Alert>
      {!isOnline && <OfflineBanner />}
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); void evaluate(); }} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <TextField id="diagnostics-environment" label="Environment" value={environment} required
          error={!valid} helperText={valid ? 'For example production or staging' : 'Use lowercase letters, digits and hyphens'}
          onChange={(e) => setEnvironment(e.target.value.trim())} />
        <Button type="submit" variant="contained" disabled={!valid || !isOnline || busy} sx={{ mt: 1 }}>
          {busy ? 'Checking…' : 'Show profile and admission'}
        </Button>
      </Box>
      {busy && <ExchangeLoading label="Evaluating the diagnostics profile" />}
      {problem && <ExchangeProblemAlert problem={problem} />}
      {result && <AdmissionResult result={result} />}
    </Box>
  );
}
