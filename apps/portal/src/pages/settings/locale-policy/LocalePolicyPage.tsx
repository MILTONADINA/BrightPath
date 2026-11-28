/**
 * Locale/country settings (feature 24 Screen Requirements; FR-007, FR-009,
 * FR-010). Shows the tenant's server-derived jurisdiction profile and the
 * curriculum/calendar variants catalogued for this school's institution type.
 * Unsupported variants read "unavailable pending its own schema". Read-only.
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { fetchLocalePolicyView } from '@/lib/api/locale-policy';
import {
  EmptyState,
  FailureState,
  LoadingState,
  OfflineBanner,
} from './LocalePolicyScreenState';
import { useOnline } from './LocalePolicyScreenState.helpers';

const RELATED_SCREENS = [
  { to: '/settings/locale-policy/level-structures', label: 'Level structure' },
  { to: '/settings/locale-policy/subjects', label: 'Subjects' },
  { to: '/settings/locale-policy/privacy-rights', label: 'Privacy requests' },
  { to: '/settings/locale-policy/safeguarding', label: 'Safeguarding' },
] as const;

export default function LocalePolicyPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useOnline();
  const view = useQuery({
    queryKey: ['locale-policy-view', organizationId],
    enabled: Boolean(organizationId) && online,
    queryFn: () => fetchLocalePolicyView(organizationId as string),
    retry: false,
  });

  return (
    <Box component="main" aria-labelledby="locale-policy-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="locale-policy-title" variant="h4" component="h1" gutterBottom>
        Locale and jurisdiction
      </Typography>
      <Box component="nav" aria-label="Locale policy screens" sx={{ mb: 2 }}>
        <List sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, p: 0 }}>
          {RELATED_SCREENS.map((screen) => (
            <ListItem key={screen.to} sx={{ width: 'auto', p: 0 }}>
              <Link component={RouterLink} to={screen.to}>
                {screen.label}
              </Link>
            </ListItem>
          ))}
        </List>
      </Box>
      <OfflineBanner online={online} />
      {view.isLoading && <LoadingState label="Loading locale settings" />}
      {view.isError && <FailureState error={view.error} />}
      {view.data && (
        <>
          <Typography component="h2" variant="h6" sx={{ mt: 2 }}>
            Jurisdiction
          </Typography>
          {view.data.jurisdiction.status === 'not_configured' ? (
            <EmptyState>
              No approved jurisdiction profile yet. Rights deadlines and retention periods stay unset until
              the approved legal matrix is recorded.
            </EmptyState>
          ) : (
            <List aria-label="Jurisdiction profile">
              <ListItem>
                <ListItemText primary="Country" secondary={view.data.jurisdiction.country_code} />
              </ListItem>
              <ListItem>
                <ListItemText primary="Legal matrix version" secondary={view.data.jurisdiction.matrix_version} />
              </ListItem>
            </List>
          )}
          <Typography component="h2" variant="h6" sx={{ mt: 3 }}>
            Curriculum and calendar variants for this school
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Institution type: {view.data.institution_type}
          </Typography>
          {view.data.variants.length === 0 ? (
            <EmptyState>No variants are catalogued for this institution type.</EmptyState>
          ) : (
            <List aria-label="Variants">
              {view.data.variants.map((v) => (
                <ListItem key={v.id} divider>
                  <ListItemText
                    primary={`${v.name} (${v.kind}, version ${v.version})`}
                    secondary={
                      v.availability === 'available'
                        ? 'Available'
                        : 'Unavailable pending its own schema and acceptance'
                    }
                    sx={{ overflowWrap: 'anywhere' }}
                  />
                  <Chip
                    size="small"
                    label={v.availability === 'available' ? 'Available' : 'Example only'}
                    aria-hidden="true"
                  />
                </ListItem>
              ))}
            </List>
          )}
          {view.data.variants_truncated && (
            <Typography variant="body2" role="status">
              Showing the first 100 variants.
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}
