import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditNoteIcon from '@mui/icons-material/EditNote';
import LockIcon from '@mui/icons-material/Lock';
import type { RestrictedFund } from '@/lib/api/restricted-funds';

const STATUS = {
  DRAFT: { label: 'Draft', Icon: EditNoteIcon },
  ACTIVE: { label: 'Approved', Icon: CheckCircleIcon },
  CLOSED: { label: 'Closed', Icon: LockIcon },
} as const;

export function FundRow({ fund, mine, busy, onEdit, onMove }: {
  fund: RestrictedFund;
  mine: boolean;
  busy: boolean;
  onEdit: () => void;
  onMove: (action: 'approve' | 'close') => void;
}) {
  const { label, Icon } = STATUS[fund.status] ?? STATUS.CLOSED;
  return (
    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
      <Icon />
      <Typography sx={{ minWidth: 280 }}>{fund.purpose_ref} ({fund.currency}): {label}</Typography>
      {fund.status === 'DRAFT' && mine && (
        <Button disabled={busy} onClick={onEdit} sx={{ minHeight: 48 }}>Edit</Button>
      )}
      {fund.status === 'DRAFT' && !mine && (
        <Button disabled={busy} variant="outlined" onClick={() => onMove('approve')} sx={{ minHeight: 48 }}>Approve</Button>
      )}
      {fund.status !== 'CLOSED' && (
        <Button disabled={busy} color="warning" onClick={() => onMove('close')} sx={{ minHeight: 48 }}>Close</Button>
      )}
    </Box>
  );
}
