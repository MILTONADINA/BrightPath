// Shared presentation for the feature 45 directory screens. MUI v7, sx only;
// status is always text; interactive targets are at least 48 px.

import { Alert, Box, Button, Card, CardActions, CardContent, Typography } from '@mui/material';
import type {
  AlumniDirectoryEntry,
} from '@/lib/api/alumni-directory';
import { DIRECTORY_ERROR_TEXT, type DirectoryError } from './directory-errors';
import { DIRECTORY_TARGET_SX, DIRECTORY_TEXT, visibleFieldRows, entryTitle } from './directory-ui.helpers';

export function DirectoryPrivacyNote() {
  return (
    <Typography variant="body2" color="text.secondary" data-testid="directory-privacy-note">
      {DIRECTORY_TEXT.privacy}
    </Typography>
  );
}

/** Announced count line. Never a count the server did not disclose. */
export function DirectoryCountLine({ count }: { count: number | null }) {
  return (
    <Typography role="status" aria-live="polite" variant="body2" data-testid="directory-count">
      {count === null ? DIRECTORY_TEXT.limited : count === 1 ? '1 alumnus matches' : `${count} alumni match`}
    </Typography>
  );
}

export function DirectoryNotice({
  testId,
  severity,
  text,
  action,
}: {
  testId: string;
  severity: 'info' | 'warning' | 'error';
  text: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <Alert
      severity={severity}
      role={severity === 'error' ? 'alert' : 'status'}
      data-testid={testId}
      action={
        action ? (
          <Button color="inherit" onClick={action.onClick} sx={DIRECTORY_TARGET_SX}>
            {action.label}
          </Button>
        ) : undefined
      }
    >
      {text}
    </Alert>
  );
}

export function DirectoryErrorNotice({ error, onRetry }: { error: DirectoryError; onRetry?: () => void }) {
  return (
    <DirectoryNotice
      testId="directory-error"
      severity={error.kind === 'network' || error.kind === 'budget' ? 'warning' : 'error'}
      text={DIRECTORY_ERROR_TEXT[error.kind]}
      action={onRetry && error.kind !== 'budget' ? { label: 'Try again', onClick: onRetry } : undefined}
    />
  );
}

export function DirectoryResultCard({
  entry,
  onOpen,
}: {
  entry: AlumniDirectoryEntry;
  onOpen: (profileId: string) => void;
}) {
  const title = entryTitle(entry);
  return (
    <Card variant="outlined" component="li" sx={{ listStyle: 'none' }} data-testid="directory-card">
      <CardContent>
        <Typography variant="h6" component="h3" sx={{ overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5 }}>
          {visibleFieldRows(entry).map((row) => (
            <Box key={row.key} sx={{ display: 'contents' }}>
              <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
                {row.label}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                {row.text}
              </Typography>
            </Box>
          ))}
        </Box>
      </CardContent>
      <CardActions>
        <Button onClick={() => onOpen(entry.profileId)} sx={DIRECTORY_TARGET_SX} aria-label={`View details for ${title}`}>
          View details
        </Button>
      </CardActions>
    </Card>
  );
}
