/** The records of one school and family, newest first, 50 a page. */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { academicFailure } from '@/lib/api/academic-versions';
import { listRecords, publishRecord, type GovernedRow } from './governedApi';
import { COPY, FAMILIES, PROOF_KINDS, type Family } from './governedCopy';
import { useKeptIntent } from './useKeptIntent';

const about = (row: GovernedRow) =>
  row.proofKind
    ? `${PROOF_KINDS[row.proofKind] ?? row.proofKind}: ${row.receiptRef ?? ''}`
    : [row.policyRef, ...row.subjects].filter(Boolean).join(' · ');

export function RecordsTable({
  family,
  schoolId,
  online,
  onEnd,
  onChange,
}: {
  family: Family;
  schoolId: string;
  online: boolean;
  onEnd: (row: GovernedRow) => void;
  onChange: (row: GovernedRow) => void;
}) {
  const spec = FAMILIES[family];
  const [chain, setChain] = useState<string | undefined>();
  const queryClient = useQueryClient();
  const { intentFor, settle } = useKeptIntent();
  const records = useInfiniteQuery({
    queryKey: ['lms-governed', family, schoolId, chain ?? ''],
    enabled: online,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listRecords(family, schoolId, pageParam, chain),
    getNextPageParam: (last) => last.nextAfter ?? undefined,
  });
  const publish = useMutation({
    mutationFn: (row: GovernedRow) => {
      const body = { schoolId, version: row.version };
      return publishRecord(family, row.id, { ...body, intentId: intentFor([row.id, body]) });
    },
    onSuccess: () => {
      settle();
      void queryClient.invalidateQueries({ queryKey: ['lms-governed', family, schoolId] });
    },
  });
  const rows = records.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      {records.isLoading && <CircularProgress aria-label={COPY.loading} />}
      {records.isError && <Alert severity="error">{academicFailure(records.error).message}</Alert>}
      {publish.isError && <Alert severity="error">{academicFailure(publish.error).message}</Alert>}
      {records.isSuccess && rows.length === 0 && <Alert severity="info">{COPY.empty}</Alert>}
      {chain && <Button onClick={() => setChain(undefined)}>Back to all records</Button>}
      {rows.length > 0 && (
        <TableContainer sx={{ mb: 2 }}>
          <Table size="small" aria-label={chain ? 'History' : spec.tab}>
            <TableHead>
              <TableRow>
                {['About', 'Act', 'Version', 'State', 'Reason', 'Actions'].map((head) => (
                  <TableCell key={head} scope="col">
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{about(row)}</TableCell>
                  <TableCell>{row.action}</TableCell>
                  <TableCell>{row.version}</TableCell>
                  <TableCell>
                    {row.stage === 'draft' ? 'Draft' : row.inForce ? 'Published, in force' : 'Published'}
                  </TableCell>
                  <TableCell>{row.reason}</TableCell>
                  <TableCell>
                    {row.publishable && (
                      <Button disabled={!online || publish.isPending} onClick={() => publish.mutate(row)}>
                        Publish
                      </Button>
                    )}
                    {row.inForce && (
                      <>
                        {family !== 'discussion-holds' && (
                          <Button disabled={!online} onClick={() => onChange(row)}>
                            Change
                          </Button>
                        )}
                        <Button color="warning" disabled={!online} onClick={() => onEnd(row)}>
                          {spec.stopLabel}
                        </Button>
                      </>
                    )}
                    {!chain && <Button onClick={() => setChain(row.chainId)}>History</Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {records.hasNextPage && (
        <Button disabled={records.isFetchingNextPage} onClick={() => void records.fetchNextPage()}>
          Show more
        </Button>
      )}
    </>
  );
}
