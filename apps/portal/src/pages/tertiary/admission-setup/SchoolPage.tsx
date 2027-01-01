/** b0101: page frame. The body is remounted when the selected school changes. */
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';

interface Props {
  title: string;
  children: (organizationId: string) => ReactNode;
}

export function SchoolPage({ title, children }: Props) {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">
        {title}
      </Typography>
      {organizationId ? (
        <Box key={organizationId} sx={{ display: 'grid', gap: 3 }}>
          {children(organizationId)}
        </Box>
      ) : (
        <Typography role="alert">Choose a school first.</Typography>
      )}
    </Box>
  );
}
