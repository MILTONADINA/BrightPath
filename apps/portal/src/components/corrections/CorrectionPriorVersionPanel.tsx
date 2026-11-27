/**
 * Feature 41 FR-008: the committed version being corrected, always visible
 * in the dialog. It is retained by the server as history; the pattern never
 * edits it in place.
 */
import { Box, Typography } from '@mui/material';
import type { CorrectionPriorVersion } from './correction.types';

export interface CorrectionPriorVersionPanelProps {
  prior: CorrectionPriorVersion;
  headingId: string;
}

export function CorrectionPriorVersionPanel({ prior, headingId }: CorrectionPriorVersionPanelProps) {
  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      data-testid="correction-prior-version"
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, mb: 2 }}
    >
      <Typography id={headingId} component="h3" variant="subtitle2" sx={{ mb: 1 }}>
        {`Saved version ${prior.version}${prior.committedAt ? `, ${prior.committedAt}` : ''}`}
      </Typography>
      <Typography component="p" variant="caption" color="text.secondary" sx={{ mb: 1 }}>
        This version stays in the record history after you correct it.
      </Typography>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'minmax(8rem, auto) 1fr', gap: 0.5 }}>
        {prior.fields.map((field) => (
          <Box key={field.label} sx={{ display: 'contents' }}>
            <Box component="dt" sx={{ fontWeight: 600, typography: 'body2' }}>
              {field.label}
            </Box>
            <Box component="dd" sx={{ m: 0, typography: 'body2' }}>
              {field.value}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
