import { Link as RouterLink, useInRouterContext } from 'react-router-dom';
import { Button, Stack } from '@mui/material';

export interface SetupLink {
  to: string;
  label: string;
}

/** The way in to the governed screens from a mounted screen. */
export function PolicySetupLinks({ links }: { links: SetupLink[] }) {
  // A screen embedded outside the router has nowhere to link to.
  if (!useInRouterContext()) return null;
  return (
    <Stack component="nav" aria-label="Policy set-up" direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      {links.map((link) => (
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

export const SCHOOL_POLICY_LINKS: SetupLink[] = [
  { to: '/admin/admissions-policies', label: 'Admissions policies' },
  { to: '/admin/legal-holds', label: 'Legal holds' },
];

export const PLATFORM_POLICY_LINKS: SetupLink[] = [
  { to: '/platform-admin/jurisdiction-profiles', label: 'Jurisdiction profiles' },
  { to: '/platform-admin/profile-cells', label: 'Profile cells' },
];
