/**
 * One draft slot as shown in the week grid and the list. A slot named by a
 * validation finding shows a written "Clash" marker with an icon, not only a colour.
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import type { TimetableDraftSlotInput } from '@/hooks/useTimetableDraft';
import { slotAnchorId, slotAriaLabel, type SlotNames } from './slot-format';

export interface DraftSlotCardProps {
  slot: TimetableDraftSlotInput;
  slotNo: number;
  names: SlotNames;
  timezone: string;
  flagged: boolean;
  /** Show the weekday (list view) as well as the time. */
  showDay?: string;
  editable: boolean;
  onRemove?: (slotNo: number) => void;
}

export function DraftSlotCard({ slot, slotNo, names, timezone, flagged, showDay, editable, onRemove }: DraftSlotCardProps) {
  const label = slotAriaLabel(slot, names, timezone);
  return (
    <Box
      id={slotAnchorId(slotNo)}
      tabIndex={-1}
      role="group"
      aria-label={`Slot ${slotNo}: ${label}${flagged ? ', has a validation problem' : ''}`}
      data-flagged={flagged ? 'true' : 'false'}
      sx={{
        border: 1,
        borderColor: flagged ? 'error.main' : 'divider',
        borderStyle: flagged ? 'dashed' : 'solid',
        borderRadius: 1,
        p: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.25,
        minWidth: 0,
        '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineStyle: 'solid' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
        <Typography variant="caption" color="text.secondary">{`Slot ${slotNo}`}</Typography>
        {flagged && (
          <Chip
            size="small"
            color="error"
            variant="outlined"
            icon={<WarningAmberIcon fontSize="small" aria-hidden />}
            label="Clash"
          />
        )}
        {editable && onRemove && (
          <IconButton
            size="small"
            aria-label={`Remove slot ${slotNo}`}
            onClick={() => onRemove(slotNo)}
            sx={{ marginInlineStart: 'auto', minWidth: 32, minHeight: 32 }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{names.subject}</Typography>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        {[showDay, `${slot.local_start} to ${slot.local_end}`].filter(Boolean).join(' ')}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
        {[names.section, names.room, names.teachers.join(', ') || null].filter(Boolean).join(' · ')}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {`${slot.local_date_from} to ${slot.local_date_to}`}
      </Typography>
    </Box>
  );
}

export default DraftSlotCard;
