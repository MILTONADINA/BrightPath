/**
 * FR-014 / US-90.8: two independent chips, one per axis. Each chip carries text, so
 * colour is never the only carrier of meaning (WCAG 2.2 AA).
 */
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import type { TranscriptAuthenticity, TranscriptScope } from '@/lib/api/transcript-issuance';
import { typeChipTexts } from './transcript-labels';

interface Props {
  scope: TranscriptScope | null;
  authenticity: TranscriptAuthenticity | null;
}

export function TranscriptTypeChips({ scope, authenticity }: Props) {
  const text = typeChipTexts(scope, authenticity);
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }} aria-label="Transcript type">
      <Chip
        size="small"
        variant={scope ? 'filled' : 'outlined'}
        label={`Scope: ${text.scope}`}
        data-testid="transcript-scope-chip"
      />
      <Chip
        size="small"
        variant={authenticity ? 'filled' : 'outlined'}
        color={authenticity === 'official' ? 'primary' : 'default'}
        label={`Authenticity: ${text.authenticity}`}
        data-testid="transcript-authenticity-chip"
      />
    </Stack>
  );
}
