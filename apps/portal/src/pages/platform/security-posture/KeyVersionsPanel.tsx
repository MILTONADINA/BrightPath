/**
 * Feature 80 posture view: key versions by purpose (GET /security/keys) with
 * last rotation and days to next rotation. Shows key ids and fingerprint
 * prefixes only; the API never returns key material.
 */
import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { KeyState, KeyVersionPage } from './security-posture-api';
import {
  COPY,
  PURPOSE_LABELS,
  fingerprintPrefix,
  formatDate,
  summariseKeys,
  type StatusTone,
} from './security-posture-model';
import { Mono, StatusChip } from './SecurityPostureParts';

const STATE_TONE: Record<KeyState, StatusTone> = {
  ACTIVE: 'pass',
  DECRYPT_ONLY: 'info',
  RETIRED: 'warn',
};

export function KeyVersionsPanel({ page }: { page: KeyVersionPage }) {
  const purposes = summariseKeys(page.items);
  return (
    <Paper component="section" aria-labelledby="posture-keys-heading" variant="outlined" sx={{ p: 2 }}>
      <Typography id="posture-keys-heading" component="h2" variant="h6" sx={{ mb: 1 }}>
        {COPY.keysTitle}
      </Typography>
      {purposes.length === 0 ? (
        <Alert severity="error">{COPY.keysEmpty}</Alert>
      ) : (
        <Stack spacing={2}>
          <TableContainer>
            <Table size="small" aria-label={COPY.tables.keyRotation}>
              <TableHead>
                <TableRow>
                  <TableCell scope="col">{COPY.columns.purpose}</TableCell>
                  <TableCell scope="col">{COPY.columns.activeKeyId}</TableCell>
                  <TableCell scope="col">{COPY.columns.lastRotation}</TableCell>
                  <TableCell scope="col">{COPY.columns.nextRotation}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {purposes.map((summary) => (
                  <TableRow key={summary.purpose}>
                    <TableCell component="th" scope="row">
                      {PURPOSE_LABELS[summary.purpose]}
                    </TableCell>
                    <TableCell>
                      {summary.active ? (
                        <Mono>{summary.active.key_id}</Mono>
                      ) : (
                        <StatusChip tone="fail" label={COPY.noActive} />
                      )}
                    </TableCell>
                    <TableCell>{formatDate(summary.lastRotation)}</TableCell>
                    <TableCell>
                      <StatusChip tone={summary.nextRotation.tone} label={summary.nextRotation.text} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TableContainer>
            <Table size="small" aria-label={COPY.tables.keyVersions}>
              <TableHead>
                <TableRow>
                  <TableCell scope="col">{COPY.columns.purpose}</TableCell>
                  <TableCell scope="col">{COPY.columns.keyId}</TableCell>
                  <TableCell scope="col">{COPY.columns.state}</TableCell>
                  <TableCell scope="col">{COPY.columns.fingerprintPrefix}</TableCell>
                  <TableCell scope="col">{COPY.columns.created}</TableCell>
                  <TableCell scope="col">{COPY.columns.retireAfter}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {purposes.flatMap((summary) =>
                  summary.versions.map((version) => (
                    <TableRow key={`${version.purpose}:${version.key_id}`}>
                      <TableCell>{PURPOSE_LABELS[version.purpose]}</TableCell>
                      <TableCell>
                        <Mono>{version.key_id}</Mono>
                      </TableCell>
                      <TableCell>
                        <StatusChip tone={STATE_TONE[version.state]} label={COPY.keyStates[version.state]} />
                      </TableCell>
                      <TableCell>
                        <Mono>{fingerprintPrefix(version.fingerprint_prefix)}</Mono>
                      </TableCell>
                      <TableCell>{formatDate(version.created_at)}</TableCell>
                      <TableCell>{formatDate(version.retire_after)}</TableCell>
                    </TableRow>
                  )),
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      )}
    </Paper>
  );
}
