import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import type { ProfileVersion } from './api';
import { contentOf } from './api';

interface Props {
  profile: ProfileVersion;
  busy: boolean;
  onPublish: () => void;
  onRetire: () => void;
}

/** The stored content in full: publication restates exactly this. */
export function VersionReview({ profile, busy, onPublish, onRetire }: Props) {
  return (
    <Box component="section" aria-label="Stored version" sx={{ maxWidth: 720, mb: 3 }}>
      <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
        {profile.country_code} version {profile.version}: {profile.status}
      </Typography>
      <Box component="pre" sx={{ p: 2, bgcolor: 'action.hover', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {JSON.stringify(contentOf(profile), null, 2)}
      </Box>
      {profile.status === 'PROPOSAL' && (profile.publication_blockers?.length ?? 0) > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Missing before this can be published:
          <Box component="ul" aria-label="Missing before publication" sx={{ my: 0, pl: 2 }}>
            {profile.publication_blockers?.map(({ claim, problem }) => (
              <li key={claim}>
                {claim === 'device_envelope_ref' ? 'device envelope record' : claim.replace(/_/g, ' ')}
                {problem === 'NO_EVIDENCE' ? ': no evidence record picked' : ': a record that another operator has not verified'}
              </li>
            ))}
          </Box>
        </Alert>
      )}
      {profile.status === 'PROPOSAL' && (
        <Alert severity="info" sx={{ mb: 2 }}>
          An operator who never edited this proposal publishes it.
        </Alert>
      )}
      <Stack direction="row" spacing={1}>
        {profile.status === 'PROPOSAL' && (
          <Button variant="contained" onClick={onPublish} disabled={busy || (profile.publication_blockers?.length ?? 0) > 0}>
            Publish as evidenced
          </Button>
        )}
        {profile.status !== 'RETIRED' && (
          <Button color="warning" onClick={onRetire} disabled={busy}>
            Retire
          </Button>
        )}
      </Stack>
    </Box>
  );
}
