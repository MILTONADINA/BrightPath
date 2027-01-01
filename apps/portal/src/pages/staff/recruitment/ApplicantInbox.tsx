/**
 * US-32.2 (staff side): application inbox and reviewer packet
 * (features/feature-32-recruitment.md, Screen Requirements). The inbox shows
 * factual completeness only: there is no score, rank or "recommended" column,
 * and rows are listed in submission order, which is not a ranking. A reviewer
 * the requisition declares conflicted is refused by the backend.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { listApplicationInbox, type InboxItem } from '@/lib/api/recruitment';
import { ApplicationEntryForm } from './components/ApplicationEntryForm';
import { CursorPager } from './components/CursorPager';
import { RecruitmentPageHeader, RecruitmentStatusGate } from './components/RecruitmentStatus';
import { RequisitionPicker } from './components/RequisitionPicker';
import { ReviewerPacketView } from './components/ReviewerPacketView';
import { useCursorStack } from './components/useCursorStack';

const STATUS_FILTERS = ['all', 'submitted', 'corrected', 'withdrawn'] as const;

function completenessText(item: InboxItem): string {
  if (!item.completeness) return 'No policy published';
  if (item.completeness.complete) return 'All required fields present';
  return `Missing: ${item.completeness.missing.join(', ')}`;
}

export default function ApplicantInbox() {
  const [requisitionId, setRequisitionId] = useState<string | null>(null);
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const pages = useCursorStack();

  const inbox = useQuery({
    queryKey: ['recruitment', 'inbox', requisitionId, status, pages.after ?? null],
    queryFn: () => listApplicationInbox(requisitionId as string, {
      after: pages.after,
      limit: 25,
      ...(status === 'all' ? {} : { status }),
    }),
    enabled: requisitionId !== null,
  });
  const rows = inbox.data?.data ?? [];

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Applications"
        description="Factual completeness only. Nothing here scores, ranks or recommends an applicant; a person decides."
      />
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <RequisitionPicker
          value={requisitionId}
          onChange={(id) => { setRequisitionId(id); setOpenId(null); pages.reset(); }}
        />
        <TextField
          select
          label="Status"
          value={status}
          onChange={(event) => { setStatus(event.target.value as (typeof STATUS_FILTERS)[number]); pages.reset(); }}
          sx={{ minWidth: 180 }}
        >
          {STATUS_FILTERS.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </TextField>
      </Box>

      {requisitionId === null ? (
        <Box sx={{ color: 'text.secondary' }}>Choose a requisition to see its applications.</Box>
      ) : (
        <RecruitmentStatusGate
          loading={inbox.isLoading}
          error={inbox.error}
          empty={rows.length === 0}
          emptyText="No applications for this requisition."
          onRetry={() => { void inbox.refetch(); }}
        >
          <Table size="small" aria-label="Application inbox">
            <TableHead>
              <TableRow>
                <TableCell>Applicant</TableCell>
                <TableCell>Submitted</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Version</TableCell>
                <TableCell>Completeness</TableCell>
                <TableCell>Notes</TableCell>
                <TableCell><Box component="span" sx={{ position: 'absolute', left: -10000 }}>Actions</Box></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((item) => (
                <TableRow key={item.id} selected={item.id === openId}>
                  <TableCell>{item.full_name ?? 'Name not provided'}</TableCell>
                  <TableCell>{new Date(item.submitted_at).toLocaleString()}</TableCell>
                  <TableCell><Chip size="small" label={item.status} /></TableCell>
                  <TableCell>{item.version}</TableCell>
                  <TableCell>{completenessText(item)}</TableCell>
                  <TableCell>
                    {item.requisition_revision_changed && <Chip size="small" variant="outlined" label="Requisition changed since applying" sx={{ mr: 0.5 }} />}
                    {item.duplicate_review_flag && <Chip size="small" variant="outlined" label="Possible duplicate" />}
                  </TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => setOpenId(item.id)} aria-label={`Open packet for ${item.full_name ?? 'applicant'}`}>
                      Open packet
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <CursorPager
            pageNumber={pages.pageNumber}
            hasMore={Boolean(inbox.data?.has_more)}
            onPrevious={pages.previous}
            onNext={() => pages.next(inbox.data?.next_after ?? null)}
          />
        </RecruitmentStatusGate>
      )}

      {requisitionId !== null && <ApplicationEntryForm key={requisitionId} requisitionId={requisitionId} />}

      {openId && <ReviewerPacketView applicationId={openId} />}
    </Box>
  );
}
