/**
 * Draft / Validated / Published state header (feature 89 screen requirements).
 * The state is always written as text; the chip colour only reinforces it.
 */
import type { ReactElement } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import EditNoteIcon from '@mui/icons-material/EditNote';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import PublishedWithChangesIcon from '@mui/icons-material/PublishedWithChanges';
import PublicIcon from '@mui/icons-material/Public';

export type DraftHeaderState = 'draft' | 'validated' | 'published';

const STATE_COPY: Record<DraftHeaderState, { label: string; hint: string; color: 'default' | 'info' | 'success' }> = {
  draft: {
    label: 'Draft',
    hint: 'Not published. Students and staff still see the current published timetable.',
    color: 'default',
  },
  validated: {
    label: 'Validated',
    hint: 'Validation passed with no errors. Publishing is a separate, deliberate step.',
    color: 'info',
  },
  published: {
    label: 'Published',
    hint: 'This version is now the current published timetable.',
    color: 'success',
  },
};

const ICON: Record<DraftHeaderState, ReactElement> = {
  draft: <EditNoteIcon fontSize="small" aria-hidden />,
  validated: <FactCheckIcon fontSize="small" aria-hidden />,
  published: <PublishedWithChangesIcon fontSize="small" aria-hidden />,
};

export interface DraftStateHeaderProps {
  name: string;
  state: DraftHeaderState;
  timezone: string;
  periodLabel?: string | null;
  revision?: number;
  slotCount: number;
  /** Version number once published. */
  versionNo?: number | null;
  unsavedChanges?: boolean;
}

export function DraftStateHeader({
  name,
  state,
  timezone,
  periodLabel,
  revision,
  slotCount,
  versionNo,
  unsavedChanges = false,
}: DraftStateHeaderProps) {
  const copy = STATE_COPY[state];
  return (
    <Box component="section" aria-label="Draft status" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
          {name}
        </Typography>
        <Chip
          icon={ICON[state]}
          label={state === 'published' && versionNo ? `${copy.label} (version ${versionNo})` : copy.label}
          color={copy.color}
          variant={state === 'draft' ? 'outlined' : 'filled'}
          data-testid="draft-state-chip"
        />
        <Chip
          icon={<PublicIcon fontSize="small" aria-hidden />}
          label={`Times in ${timezone} (school time)`}
          variant="outlined"
          size="small"
        />
        {unsavedChanges && <Chip label="Unsaved changes" variant="outlined" size="small" color="warning" />}
      </Stack>
      <Typography variant="body2" color="text.secondary" role="status" aria-live="polite">
        {copy.hint}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {[periodLabel ? `Period: ${periodLabel}` : null, `${slotCount} slot${slotCount === 1 ? '' : 's'}`, revision ? `Revision ${revision}` : null]
          .filter(Boolean)
          .join(' · ')}
      </Typography>
    </Box>
  );
}

export default DraftStateHeader;
