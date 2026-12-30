import { Link as RouterLink, useInRouterContext } from 'react-router-dom';
import { Button, Stack } from '@mui/material';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import type { SetupLink } from './policy-links';

/** The way in to the governed screens from a mounted screen. */
export function PolicySetupLinks({ links }: { links: SetupLink[] }) {
  // A screen embedded outside the router has nowhere to link to.
  if (!useInRouterContext()) return null;
  return (
    <Stack
      component="nav"
      aria-label="Policy set-up"
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1 }}
    >
      {links
        .filter((link) => portalRouteInBuild(link.to))
        .map((link) => (
          <Button
            key={link.to}
            component={RouterLink}
            to={link.to}
            variant="outlined"
            sx={{ minHeight: 48 }}
          >
            {link.label}
          </Button>
        ))}
    </Stack>
  );
}
