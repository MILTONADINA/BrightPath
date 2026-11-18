// Shared presentation for the feature 45 directory screens. MUI v7, sx only;
// status is always text; interactive targets are at least 48 px.

import { Alert, Box, Button, Card, CardActions, CardContent, Typography } from '@mui/material';
import type {
  AlumniDirectoryEntry,
  AlumniDirectoryFilterField,
  AlumniDirectoryFilters,
} from '@/lib/api/alumni-directory';
import { DIRECTORY_ERROR_TEXT, type DirectoryError } from './directory-errors';

export const DIRECTORY_TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/** Microcopy from the spec (Screen Requirements, UX Content). */
export const DIRECTORY_TEXT = {
  limited: 'Results are limited by privacy settings',
  empty: 'No alumni match the filters you are allowed to use',
  privacy:
    'You only see alumni who chose to share their details with school staff for the alumni directory, and only the details they chose to share. Contact details are never shown or searchable here.',
  offline:
    'The alumni directory needs a connection. You are offline, and no directory information is kept on this device. Reconnect to search.',
  stale:
    'These results may be out of date, so they are hidden. Refresh to see results under the current privacy settings.',
  loading: 'Loading alumni directory',
  denied: 'The alumni directory is not available to you.',
  noFilters:
    'Filters are not available for your access. You can still browse the alumni shared with you.',
} as const;

/** Human labels for the closed DTO field vocabulary. */
const FIELD_LABEL: Record<string, string> = {
  NAME: 'Name',
  GRADUATION_YEAR: 'Graduation year',
  PROGRAMME: 'Programme',
  INDUSTRY: 'Industry',
  EMPLOYER: 'Employer',
  LOCATION_COUNTRY: 'Country',
  MENTORSHIP_AVAILABILITY: 'Mentorship',
};

/** Field keys that are never rendered even if a server ever sent them (FR-002). */
const CONTACT_KEY = /email|phone|mobile|address|contact/i;

export function directoryFieldLabel(key: string): string {
  return FIELD_LABEL[key] ?? 'Other detail';
}

function valueText(key: string, value: string | null): string {
  if (value === null || value.trim() === '') return 'Not provided';
  if (key === 'MENTORSHIP_AVAILABILITY') {
    return value === 'AVAILABLE' ? 'Available to mentor' : 'Not available to mentor';
  }
  return value;
}

/**
 * Only the fields the server returned, minus the name (shown as the title),
 * in the server's vocabulary order. Unknown keys are labelled generically so
 * a new published field is never silently dropped or given a guessed meaning;
 * contact-like keys are dropped outright.
 */
export function visibleFieldRows(entry: AlumniDirectoryEntry): { key: string; label: string; text: string }[] {
  const order = Object.keys(FIELD_LABEL);
  return Object.entries(entry.fields)
    .filter(([key]) => key !== 'NAME' && !CONTACT_KEY.test(key))
    .sort(([a], [b]) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib);
    })
    .map(([key, value]) => ({ key, label: directoryFieldLabel(key), text: valueText(key, value) }));
}

export function entryTitle(entry: AlumniDirectoryEntry): string {
  const name = entry.fields.NAME;
  return typeof name === 'string' && name.trim() ? name : 'Name not shared';
}

/**
 * Filter fields the server says this caller may use. AlumniDirectoryPageDto
 * declares no allowed-filter signal today, so this is always empty: deny by
 * default. Never fall back to a hard-coded field list (it could offer a field
 * the caller holds no grant for). See .git/p5-stage/portal-directory/notes.md.
 */
export function allowedFiltersFromServer(): AlumniDirectoryFilterField[] {
  return [];
}

/** Drop every filter the caller is not allowed to use before sending. */
export function pruneFilters(
  filters: AlumniDirectoryFilters,
  allowed: readonly AlumniDirectoryFilterField[],
): AlumniDirectoryFilters {
  const out: AlumniDirectoryFilters = {};
  for (const field of allowed) {
    const values = filters[field];
    if (values?.length) out[field] = values;
  }
  return out;
}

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
