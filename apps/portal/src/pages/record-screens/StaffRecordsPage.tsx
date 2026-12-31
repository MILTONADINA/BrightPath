/**
 * Feature 62 school records (SR-002, SR-003): department memberships, subject
 * assignments and milestone definitions. Draft, publication by a second named
 * person and the version list. The server decides who may do each step.
 */
import { Fragment, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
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
import { useAuth } from '@/contexts/AuthContext';
import { academicFailure } from '@/lib/api/academic-versions';
import {
  AcademicEmpty,
  AcademicLoading,
  AcademicOfflineBanner,
} from '@/pages/academic/versions/AcademicVersionStates';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { Failure } from './RecordStates';
import { callOperation, type ChoiceKind } from './recordApi';
import { useChoiceLabels } from './useChoiceLabels';
import { useRecordAction } from './useRecordAction';
import { StaffRecordForm, type StaffBase } from './StaffRecordForm';
import { StaffDraftReview } from './StaffDraftReview';
import { useFirstOpenTab } from './useFirstOpenTab';
import {
  STAFF_FAMILIES,
  type SchoolRecordRow,
  type StaffField,
  type StaffFamily,
} from './staffRecordsModel';

interface Page {
  data: SchoolRecordRow[];
  meta: { nextCursor: string | null };
}

const FAMILY_KEYS = Object.keys(STAFF_FAMILIES) as StaffFamily[];

function FamilyRecords({
  family,
  organizationId,
  online,
  onRefused,
}: {
  family: StaffFamily;
  organizationId: string;
  online: boolean;
  onRefused: (family: StaffFamily) => void;
}) {
  const spec = STAFF_FAMILIES[family];
  const fields: readonly StaffField[] = spec.fields;
  const [base, setBase] = useState<StaffBase | null>(null);
  const records = useInfiniteQuery({
    queryKey: ['school-records', family, organizationId],
    enabled: online,
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      callOperation<Page>(spec.list, {
        path: { organizationId },
        params: { limit: 50, cursor: pageParam },
      }),
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  const publish = useRecordAction<string>(
    (versionId, intent_id) =>
      callOperation(spec.publish, { path: { organizationId, versionId }, data: { intent_id } }),
    ['school-records', family, organizationId]
  );

  const rows = records.data?.pages.flatMap((page) => page.data) ?? [];
  const idsOf = (kind: ChoiceKind) =>
    fields.flatMap((f) =>
      f.kind === kind
        ? rows.flatMap((row) => [
            String(row.payload[f.name] ?? ''),
            String(row.in_force?.payload[f.name] ?? ''),
          ])
        : []
    );
  const names = {
    staff: useChoiceLabels('staff', idsOf('staff')),
    department: useChoiceLabels('department', idsOf('department')),
    subject: useChoiceLabels('subject', idsOf('subject')),
  };
  const nameOf = (kind: ChoiceKind, id: string) =>
    kind === 'staff' || kind === 'department' || kind === 'subject' ? names[kind](id) : undefined;
  const denied = records.isError && academicFailure(records.error).kind === 'denied';
  useEffect(() => {
    if (denied) onRefused(family);
  }, [denied, family, onRefused]);
  const summary = (row: SchoolRecordRow) =>
    family === 'milestone'
      ? [row.payload.domain, row.payload.milestone_name].join(' · ')
      : fields
          .flatMap((f) =>
            f.kind === 'staff' || f.kind === 'department' || f.kind === 'subject'
              ? [names[f.kind](String(row.payload[f.name] ?? '')) ?? f.label]
              : []
          )
          .join(' · ');
  const latest = (row: SchoolRecordRow) =>
    !rows.some((r) => r.record_key === row.record_key && r.version_no > row.version_no);

  return (
    <>
      {records.isLoading && <AcademicLoading label="Loading records" />}
      {records.isError && <Failure error={records.error} />}
      {records.isSuccess && rows.length === 0 && <AcademicEmpty>No records yet.</AcademicEmpty>}
      {publish.isError && <Failure error={publish.error} />}
      {rows.length > 0 && (
        <TableContainer sx={{ mb: 3 }}>
          <Table size="small" aria-label={`${spec.title} versions`}>
            <TableHead>
              <TableRow>
                {['Record', 'Version', 'Takes effect', 'State', 'Reason', 'Actions'].map((head) => (
                  <TableCell key={head} scope="col">
                    {head}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <Fragment key={row.id}>
                  <TableRow>
                    <TableCell>{summary(row)}</TableCell>
                    <TableCell>{row.version_no}</TableCell>
                    <TableCell>{new Date(row.effective_from).toLocaleString()}</TableCell>
                    <TableCell>{`${row.published_at ? 'Published' : 'Draft'}${row.ends ? ', ends the record' : ''}`}</TableCell>
                    <TableCell>{row.reason}</TableCell>
                    <TableCell>
                      {!row.published_at && (
                        <Button
                          disabled={!online || publish.isPending}
                          onClick={() => publish.mutate(row.id)}
                        >
                          Publish
                        </Button>
                      )}
                      {latest(row) && !row.ends && (
                        <Button disabled={!online} onClick={() => setBase({ row, ends: false })}>
                          Change
                        </Button>
                      )}
                      {latest(row) && !row.ends && row.published_at && (
                        <Button
                          color="warning"
                          disabled={!online}
                          onClick={() => setBase({ row, ends: true })}
                        >
                          End
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                  {!row.published_at && (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <StaffDraftReview fields={fields} row={row} nameOf={nameOf} />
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
      <StaffRecordForm
        key={base ? `${base.row.id}:${base.ends}` : 'new'}
        family={family}
        organizationId={organizationId}
        base={base}
        online={online}
        onDone={() => setBase(null)}
      />
    </>
  );
}

export default function StaffRecordsPage() {
  const online = useOnline();
  const organizationId = useAuth().getCurrentOrganizationId();
  const { current: family, pick, refused } = useFirstOpenTab(FAMILY_KEYS);
  return (
    <Box component="main" aria-labelledby="staff-records-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="staff-records-title" variant="h4" component="h1" gutterBottom>
        Staff and school records
      </Typography>
      <AcademicOfflineBanner online={online} />
      <Tabs
        value={family}
        onChange={(_e, next: StaffFamily) => pick(next)}
        variant="scrollable"
        sx={{ mb: 2 }}
      >
        {FAMILY_KEYS.map((key) => (
          <Tab key={key} value={key} label={STAFF_FAMILIES[key].title} />
        ))}
      </Tabs>
      {organizationId ? (
        <FamilyRecords
          key={family}
          family={family}
          organizationId={organizationId}
          online={online}
          onRefused={refused}
        />
      ) : (
        <Alert severity="info">No school is selected for this account.</Alert>
      )}
    </Box>
  );
}
