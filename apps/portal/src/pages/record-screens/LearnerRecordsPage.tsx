/**
 * Feature 03 FR-017: achievements, certificates and sports team membership.
 * Draft, publication by a second school-named person, version list and
 * revocation. The server decides who may do each step. Online only.
 */
import { Fragment, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { academicFailure } from '@/lib/api/academic-versions';
import {
  AcademicEmpty,
  AcademicLoading,
  AcademicOfflineBanner,
} from '@/pages/academic/versions/AcademicVersionStates';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { Failure } from './RecordStates';
import { callOperation } from './recordApi';
import { useChoiceLabels } from './useChoiceLabels';
import { useRecordAction } from './useRecordAction';
import { LearnerRecordForm } from './LearnerRecordForm';
import { LearnerDraftReview } from './LearnerDraftReview';
import { NewTeamDialog } from './NewTeamDialog';
import { RevokeDialog } from './RevokeDialog';
import { useFirstOpenTab } from './useFirstOpenTab';
import { FAMILIES, type LearnerFamily, type LearnerRecordRow } from './learnerRecordsModel';

interface Page {
  data: LearnerRecordRow[];
  meta: { hasMore?: boolean; nextCursor?: string | null };
}

const FAMILY_KEYS = Object.keys(FAMILIES) as LearnerFamily[];

function FamilyRecords({
  family,
  online,
  onRefused,
}: {
  family: LearnerFamily;
  online: boolean;
  onRefused: (family: LearnerFamily) => void;
}) {
  const [revoking, setRevoking] = useState<LearnerRecordRow | null>(null);
  const [base, setBase] = useState<LearnerRecordRow | null>(null);
  const records = useInfiniteQuery({
    queryKey: ['learner-records', family],
    enabled: online,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      callOperation<Page>('LearnerRecordController_list', {
        path: { family },
        params: { limit: 50, cursor: pageParam },
      }),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  const publish = useRecordAction<string>(
    (versionId, intent_id) =>
      callOperation('LearnerRecordController_publish', {
        path: { family, versionId },
        data: { intent_id },
      }),
    ['learner-records', family]
  );
  const revoke = useRecordAction<{ row: LearnerRecordRow; reason: string }>(
    ({ row, reason }, intent_id) =>
      callOperation(FAMILIES[family].draftKey, {
        data: {
          intent_id,
          student_id: row.student_id,
          record_id: row.record_id,
          base_version: row.version,
          action: 'REVOKE',
          reason,
        },
      }),
    ['learner-records', family],
    () => setRevoking(null)
  );
  const denied = records.isError && academicFailure(records.error).kind === 'denied';
  useEffect(() => {
    if (denied) onRefused(family);
  }, [denied, family, onRefused]);

  const rows = records.data?.pages.flatMap((page) => page.data) ?? [];
  const nameOf = useChoiceLabels(
    'learner',
    rows.map((row) => row.student_id)
  );
  const learner = (id: string) => nameOf(id) ?? 'Learner';
  const latest = (row: LearnerRecordRow) =>
    !rows.some((r) => r.record_id === row.record_id && r.version > row.version);

  return (
    <>
      {records.isLoading && <AcademicLoading label="Loading records" />}
      {records.isError && <Failure error={records.error} />}
      {records.isSuccess && rows.length === 0 && <AcademicEmpty>No records yet.</AcademicEmpty>}
      {publish.isError && <Failure error={publish.error} />}
      {revoke.isError && <Failure error={revoke.error} />}
      {rows.length > 0 && (
        <TableContainer sx={{ mb: 3 }}>
          <Table size="small" aria-label={`${FAMILIES[family].title} versions`}>
            <TableHead>
              <TableRow>
                {['Learner', 'Record', 'Version', 'State', 'Actions'].map((head) => (
                  <TableCell key={head} scope="col">
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <Fragment key={row.version_id}>
                  <TableRow>
                    <TableCell>{learner(row.student_id)}</TableCell>
                    <TableCell>
                      {row.action === 'REVOKE'
                        ? 'Revocation'
                        : (row.content?.title ?? row.content?.position ?? 'Record')}
                    </TableCell>
                    <TableCell>{row.version}</TableCell>
                    <TableCell>{row.published_at ? 'Published' : 'Draft'}</TableCell>
                    <TableCell>
                      {!row.published_at && (
                        <Button
                          disabled={!online || publish.isPending}
                          onClick={() => publish.mutate(row.version_id)}
                        >
                          Publish
                        </Button>
                      )}
                      {latest(row) && row.action === 'SET' && (
                        <Button disabled={!online} onClick={() => setBase(row)}>
                          Change
                        </Button>
                      )}
                      {latest(row) && row.action === 'SET' && row.published_at && (
                        <Button
                          color="warning"
                          disabled={!online || revoke.isPending}
                          onClick={() => setRevoking(row)}
                        >
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                  {!row.published_at && (
                    <TableRow>
                      <TableCell colSpan={5}>
                        <LearnerDraftReview family={family} row={row} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {records.hasNextPage && (
        <Button
          disabled={records.isFetchingNextPage}
          onClick={() => void records.fetchNextPage()}
          sx={{ mb: 3 }}
        >
          Show more
        </Button>
      )}
      {revoking && (
        <RevokeDialog
          disabled={!online || revoke.isPending}
          onCancel={() => setRevoking(null)}
          onConfirm={(reason) => revoke.mutate({ row: revoking, reason })}
        />
      )}
      <LearnerRecordForm
        key={base?.version_id ?? 'new'}
        family={family}
        base={base}
        online={online}
        onDone={() => setBase(null)}
      />
    </>
  );
}

export default function LearnerRecordsPage() {
  const online = useOnline();
  const { current: family, pick, refused } = useFirstOpenTab(FAMILY_KEYS);
  const [creatingTeam, setCreatingTeam] = useState(false);
  return (
    <Box component="main" aria-labelledby="learner-records-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="learner-records-title" variant="h4" component="h1" gutterBottom>
        Learner records
      </Typography>
      <AcademicOfflineBanner online={online} />
      <Tabs
        value={family}
        onChange={(_e, next: LearnerFamily) => pick(next)}
        variant="scrollable"
        sx={{ mb: 2 }}
      >
        {FAMILY_KEYS.map((key) => (
          <Tab key={key} value={key} label={FAMILIES[key].title} />
        ))}
      </Tabs>
      {family === 'sports-team-membership' && (
        <Button
          variant="outlined"
          disabled={!online}
          onClick={() => setCreatingTeam(true)}
          sx={{ mb: 2, minHeight: 48 }}
        >
          New team
        </Button>
      )}
      <NewTeamDialog open={creatingTeam} online={online} onClose={() => setCreatingTeam(false)} />
      <FamilyRecords key={family} family={family} online={online} onRefused={refused} />
    </Box>
  );
}
