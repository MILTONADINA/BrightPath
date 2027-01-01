/** History with drafts, publication by a second person, withdrawal. Online only. */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AcademicEmpty,
  AcademicLoading,
  AcademicOfflineBanner,
} from '@/pages/academic/versions/AcademicVersionStates';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { Failure } from '@/pages/record-screens/RecordStates';
import { RecordDraftForm } from './RecordDraftForm';
import { WithdrawDialog } from './WithdrawDialog';
import { call, type Page } from './recordsApi';
import type { RecordKind } from './recordsConfig';
import { useIntents, useSchoolKey } from './useIntents';

interface Row {
  id: string;
  action: 'set' | 'withdraw';
  summary: string;
  reason: string;
  evidenceRef: string;
  baseVersion: number;
  version: number | null;
  draftedByMe: boolean;
  newest: boolean;
}

export default function RecordScreen({ kind }: { kind: RecordKind }) {
  const online = useOnline();
  const school = useSchoolKey();
  const intents = useIntents();
  const queries = useQueryClient();
  const [page, setPage] = useState({ school, after: '' });
  const after = page.school === school ? page.after : '';
  const [withdrawing, setWithdrawing] = useState<Row | null>(null);
  const records = useQuery({
    queryKey: ['lms-records', school, kind.key, after],
    enabled: online,
    retry: false,
    queryFn: () => call<Page<Row>>(kind.list, { params: { after: after || undefined } }),
  });
  const refresh = () => queries.invalidateQueries({ queryKey: ['lms-records'] });
  const publish = useMutation({
    mutationFn: (row: Row) => {
      const intentId = intents.idFor({ publish: row.id });
      const data = { intentId, baseVersion: row.baseVersion };
      return call(kind.publish, { draftId: row.id, data, intentId });
    },
    onSettled: refresh,
  });
  const withdraw = useMutation({
    mutationFn: (body: { targetDraftId: string; reason: string; evidenceRef: string }) => {
      const intentId = intents.idFor(body);
      return call(kind.draft, { data: { ...body, action: 'withdraw', intentId }, intentId });
    },
    onSuccess: async (_answer, body) => {
      intents.done(body);
      setWithdrawing(null);
      await refresh();
    },
    onError: () => setWithdrawing(null),
  });
  const rows = records.data?.items ?? [];

  return (
    <Box component="main" aria-labelledby="lms-record-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="lms-record-title" variant="h4" component="h1" gutterBottom>
        {kind.title}
      </Typography>
      <AcademicOfflineBanner online={online} />
      {records.isLoading && <AcademicLoading label="Loading history" />}
      {records.isError && <Failure error={records.error} />}
      {records.isSuccess && rows.length === 0 && (
        <AcademicEmpty>No records yet. Save a draft below.</AcademicEmpty>
      )}
      {publish.isError && <Failure error={publish.error} />}
      {withdraw.isError && <Failure error={withdraw.error} />}
      {rows.length > 0 && (
        <TableContainer sx={{ mb: 2 }}>
          <Table size="small" aria-label={`${kind.title} history`}>
            <TableHead>
              <TableRow>
                {['Record', 'Reason and evidence', 'State', 'Actions'].map((head) => (
                  <TableCell key={head} scope="col">
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    {row.action === 'withdraw' ? 'Withdrawal: ' : ''}
                    {row.summary}
                  </TableCell>
                  <TableCell>
                    {row.reason} · {row.evidenceRef}
                  </TableCell>
                  <TableCell>
                    {row.version !== null
                      ? `Published, version ${row.version}`
                      : row.newest
                        ? 'Draft'
                        : 'Replaced draft'}
                  </TableCell>
                  <TableCell>
                    {row.version === null && row.newest && !row.draftedByMe && (
                      <Button disabled={!online || publish.isPending} onClick={() => publish.mutate(row)}>
                        Publish
                      </Button>
                    )}
                    {row.version !== null && row.newest && row.action === 'set' && (
                      <Button color="warning" disabled={!online} onClick={() => setWithdrawing(row)}>
                        Withdraw
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {after && <Button onClick={() => setPage({ school, after: '' })}>First page</Button>}
      {records.data?.nextAfter && (
        <Button onClick={() => setPage({ school, after: records.data.nextAfter ?? '' })}>Next page</Button>
      )}
      {withdrawing && (
        <WithdrawDialog
          disabled={!online || withdraw.isPending}
          onCancel={() => setWithdrawing(null)}
          onConfirm={(reason, evidenceRef) =>
            withdraw.mutate({ targetDraftId: withdrawing.id, reason, evidenceRef })
          }
        />
      )}
      <RecordDraftForm key={school} kind={kind} online={online} />
    </Box>
  );
}
