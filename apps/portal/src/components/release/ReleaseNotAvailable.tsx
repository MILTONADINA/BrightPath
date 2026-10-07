/**
 * INV-AUTHZ-034 — the state a user sees for a page their release does not
 * include. It states a fact about the release, never about the user's role or a
 * fault, and it always offers a way out when one exists.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router-dom';

export type ReleaseNotAvailableReason = 'NOT_ADMITTED' | 'NOTHING_AVAILABLE';

interface ReleaseNotAvailableProps {
  reason: ReleaseNotAvailableReason;
  /** A page the user can open instead, when there is one. */
  homeHref?: string;
  /** Offered when the state is shown outside the shell, which has no menu. */
  onSignOut?: () => void;
}

const COPY: Record<ReleaseNotAvailableReason, { title: string; body: string }> = {
  NOT_ADMITTED: {
    title: "This page isn't available in this release",
    body:
      "The release your school is using doesn't include this page yet. " +
      'If you expected to use it, ask your administrator.',
  },
  NOTHING_AVAILABLE: {
    title: "BrightPath isn't available in this release yet",
    body:
      'No features are switched on for your school in the current release. ' +
      'Ask your administrator when they will be.',
  },
};

export function ReleaseNotAvailable({ reason, homeHref, onSignOut }: ReleaseNotAvailableProps) {
  const { title, body } = COPY[reason];
  return (
    <Box
      data-testid="release-not-available"
      sx={{
        minHeight: 320,
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        p: 3,
      }}
    >
      <Box sx={{ maxWidth: 480 }}>
        <Typography component="h1" variant="h5" sx={{ mb: 1 }}>
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mb: homeHref || onSignOut ? 3 : 0 }}>
          {body}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
          {homeHref && (
            <Button component={Link} to={homeHref} variant="contained">
              Go to an available page
            </Button>
          )}
          {onSignOut && (
            <Button variant="text" onClick={onSignOut}>
              Sign out
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
}
