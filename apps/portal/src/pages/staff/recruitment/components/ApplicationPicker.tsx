/**
 * Chooses one published requisition and one of its applications. Both lists
 * are bounded first pages (at most 100) and are shown in submission order,
 * which is not a ranking.
 */
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { InboxItem, RequisitionListItem } from '@/lib/api/recruitment';
import { useInboxItem, useRequisitionById } from './recruitment-queries';
import { RecruitmentErrorAlert } from './RecruitmentStatus';

export interface PickedApplication {
  requisition: RequisitionListItem | null;
  application: InboxItem | null;
}

interface Props {
  requisitionId: string | null;
  applicationId: string | null;
  onChange: (next: { requisitionId: string | null; applicationId: string | null }) => void;
}

export function ApplicationPicker({ requisitionId, applicationId, onChange }: Props) {
  const { list } = useRequisitionById(requisitionId);
  const { inbox } = useInboxItem(requisitionId, applicationId);
  const error = list.error ?? inbox.error;
  return (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <TextField
        select
        label="Requisition"
        value={requisitionId ?? ''}
        onChange={(event) => onChange({ requisitionId: event.target.value, applicationId: null })}
        disabled={list.isLoading}
        sx={{ minWidth: 260 }}
      >
        {(list.data?.data ?? []).map((row) => (
          <MenuItem key={row.id} value={row.id}>{row.purpose ?? 'Untitled'} (v{row.version_no})</MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label="Application"
        value={applicationId ?? ''}
        onChange={(event) => onChange({ requisitionId, applicationId: event.target.value })}
        disabled={requisitionId === null || inbox.isLoading}
        sx={{ minWidth: 260 }}
      >
        {(inbox.data?.data ?? []).map((row) => (
          <MenuItem key={row.id} value={row.id}>{row.full_name ?? 'Name not provided'} · {row.status}</MenuItem>
        ))}
      </TextField>
      {error !== null && error !== undefined && <RecruitmentErrorAlert error={error} />}
    </Box>
  );
}
