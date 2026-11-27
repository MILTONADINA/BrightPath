/**
 * CountryProfileCard: the school's selected country profile (feature 11,
 * Screen Requirements "Country profile page").
 *
 * Shows name, version and a status chip (EVIDENCED; never "Enabled"), a plain
 * statement of what is and is not supported, and the honest loading, empty,
 * error, denied, offline, paused and conflict states.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { CountryProfileSelector } from './CountryProfileSelector';
import { useTenantCountryProfile } from './hooks';
import { presentStatus } from './status';
import type { CountryProfileVersion } from './types';

function ProfileSummary({ profile }: { profile: CountryProfileVersion }) {
  const status = presentStatus(profile.status);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography component="h3" variant="h6" sx={{ fontWeight: 600 }}>
          {profile.name}
        </Typography>
        <Chip
          label={status.chip}
          color={status.color}
          size="small"
          data-testid="country-profile-status-chip"
        />
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {`${profile.country_code} · Version ${profile.version}`}
      </Typography>
      <Alert severity={status.selectable ? 'info' : 'warning'} data-testid="country-profile-statement">
        {status.statement}
      </Alert>
      {profile.supported_scope && (
        <Typography variant="body2" data-testid="country-profile-scope">
          {profile.supported_scope}
        </Typography>
      )}
    </Box>
  );
}

export function CountryProfileCard() {
  const isOnline = useOnlineStatus();
  const query = useTenantCountryProfile();

  let body: React.ReactNode;
  if (!isOnline) {
    body = (
      <Alert severity="warning" data-testid="country-profile-offline">
        <strong>{COPY.onlineRequired}</strong> {COPY.offline}
      </Alert>
    );
  } else if (query.isLoading) {
    body = (
      <Box aria-busy="true" aria-label="Loading country profile" data-testid="country-profile-loading">
        <Skeleton variant="text" width="40%" height={32} />
        <Skeleton variant="text" width="25%" />
        <Skeleton variant="rounded" height={48} />
      </Box>
    );
  } else if (query.error) {
    const kind = classifyApiFailure(query.error);
    if (kind === 'denied' || kind === 'unauthenticated') {
      body = <Alert severity="error" data-testid="country-profile-denied">{COPY.denied}</Alert>;
    } else if (kind === 'paused') {
      body = <Alert severity="warning" data-testid="country-profile-paused">{COPY.paused}</Alert>;
    } else {
      body = (
        <Alert
          severity="error"
          data-testid="country-profile-error"
          action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>{COPY.retry}</Button>}
        >
          {kind === 'offline' ? failureMessage(kind) : COPY.loadFailed}
        </Alert>
      );
    }
  } else if (!query.data?.profile) {
    body = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }} data-testid="country-profile-empty">
        <Typography sx={{ fontWeight: 600 }}>{COPY.profileEmpty}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{COPY.profileEmptyHelp}</Typography>
        <CountryProfileSelector selection={query.data ?? null} />
      </Box>
    );
  } else {
    body = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <ProfileSummary profile={query.data.profile} />
        <CountryProfileSelector selection={query.data} />
      </Box>
    );
  }

  return (
    <Card variant="outlined" component="section" aria-labelledby="country-profile-heading">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography id="country-profile-heading" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {COPY.profileTitle}
        </Typography>
        {body}
      </CardContent>
    </Card>
  );
}
