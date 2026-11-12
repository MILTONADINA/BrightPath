/**
 * ProfileRulesCard: the "Country profile rules" section of the validation
 * rules page. Read-only, plain language, no regex editing. Shows the honest
 * loading, empty, error (retry), denied and offline states.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useTenantCountryProfile } from './hooks';
import { ProfileRulesList } from './ProfileRulesList';
import { RtlScope } from './RtlScope';
import { isSelectableStatus, presentStatus } from './status';

export function ProfileRulesCard() {
  const isOnline = useOnlineStatus();
  const query = useTenantCountryProfile();
  const profile = query.data?.profile ?? null;

  let body: React.ReactNode;
  if (!isOnline) {
    body = <Alert severity="warning"><strong>{COPY.onlineRequired}</strong> {COPY.offline}</Alert>;
  } else if (query.isLoading) {
    body = <Skeleton variant="rounded" height={96} aria-label="Loading country profile rules" />;
  } else if (query.error) {
    const kind = classifyApiFailure(query.error);
    body = kind === 'denied' || kind === 'unauthenticated'
      ? <Alert severity="error">{COPY.denied}</Alert>
      : (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>{COPY.retry}</Button>}
        >
          {kind === 'paused' || kind === 'offline' ? failureMessage(kind) : COPY.loadFailed}
        </Alert>
      );
  } else if (!profile) {
    body = <Typography sx={{ color: 'text.secondary' }}>{COPY.profileEmpty}</Typography>;
  } else if (!isSelectableStatus(profile.status)) {
    body = <Alert severity="warning">{presentStatus(profile.status).statement}</Alert>;
  } else {
    body = (
      <RtlScope direction={profile.direction}>
        <ProfileRulesList profile={profile} />
      </RtlScope>
    );
  }

  return (
    <Card variant="outlined" component="section" aria-labelledby="profile-rules-heading">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Typography id="profile-rules-heading" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {COPY.rulesTitle}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{COPY.rulesHelp}</Typography>
        {body}
      </CardContent>
    </Card>
  );
}
