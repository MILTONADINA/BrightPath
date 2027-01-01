/**
 * Feature 80 FR-023.c: every release evidence record in pages, newest first,
 * with the correction that replaces each one. Only a record still in force can
 * be corrected.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { EvidenceStepUp } from './EvidenceStepUp';
import { RECORDS_KEY, fetchEvidenceRecords, type EvidenceRecord } from './release-evidence-api';
import { CODES, asPostureError } from './security-posture-api';
import { COPY, formatDate } from './security-posture-model';
import { Mono, PanelSkeleton, PostureErrorAlert } from './SecurityPostureParts';

interface Props {
  onCorrect: (record: EvidenceRecord) => void;
}

export function EvidenceRecords({ onCorrect }: Props) {
  const [cursor, setCursor] = useState<string | null>(null);
  const query = useQuery({
    queryKey: [...RECORDS_KEY, cursor],
    queryFn: () => fetchEvidenceRecords(cursor),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const code = asPostureError(query.error)?.code;
  const reload = () => void query.refetch();

  let body;
  if (query.isPending) body = <PanelSkeleton label="Loading evidence records" />;
  else if (code === CODES.stepUpRequired) body = <EvidenceStepUp onConfirmed={reload} />;
  else if (code === CODES.capabilityDenied)
    body = <Alert severity="info">Reading the records needs the release evidence read duty.</Alert>;
  else if (query.isError) body = <PostureErrorAlert error={query.error} onRetry={reload} />;
  else if (query.data.items.length === 0) body = <Alert severity="warning">No evidence has been recorded.</Alert>;
  else
    body = (
      <TableContainer>
        <Table size="small" aria-label="Release evidence records">
          <TableHead>
            <TableRow>
              {['Surface', 'Evidence', 'Result', 'Population', 'Captured', 'Artifact', 'Correction'].map((title) => (
                <TableCell key={title} scope="col">
                  {title}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {query.data.items.map((record) => (
              <TableRow key={record.id}>
                <TableCell>{COPY.surfaces[record.surface]}</TableCell>
                <TableCell>{record.kind}</TableCell>
                <TableCell>{record.result}</TableCell>
                <TableCell>{record.population_count}</TableCell>
                <TableCell>{formatDate(record.captured_at)}</TableCell>
                <TableCell>
                  <Mono>{record.artifact_digest.slice(0, 12)}</Mono>
                </TableCell>
                <TableCell>
                  {record.superseded_by_id ? (
                    'Replaced'
                  ) : (
                    <Button size="small" onClick={() => onCorrect(record)}>
                      Correct this record
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );

  return (
    <Paper component="section" aria-labelledby="evidence-records-heading" variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography id="evidence-records-heading" component="h2" variant="h6">
          Evidence records
        </Typography>
        {body}
        <Stack direction="row" spacing={1}>
          {cursor && <Button onClick={() => setCursor(null)}>First page</Button>}
          {query.data?.next_cursor && <Button onClick={() => setCursor(query.data.next_cursor)}>Next page</Button>}
        </Stack>
      </Stack>
    </Paper>
  );
}
