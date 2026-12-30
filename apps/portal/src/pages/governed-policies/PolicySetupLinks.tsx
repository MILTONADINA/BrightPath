import { Link as RouterLink } from 'react-router-dom';
import { Button, Stack } from '@mui/material';

export interface SetupLink {
  to: string;
  label: string;
}

/** The way in to the governed screens from a mounted screen. */
export function PolicySetupLinks({ links }: { links: SetupLink[] }) {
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
