/**
 * Online-only notice for feature-67 discussion and unlocking screens
 * (release 1). Nothing is queued or replayed: a reply typed while offline is
 * lost if the page is left, and every action fails at once until the
 * connection returns.
 */

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function DiscussionOfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <Alert severity="warning" role="status" aria-live="polite">
      <AlertTitle>You are offline</AlertTitle>
      Discussions work online only. Unsaved replies are lost if you leave this page, and nothing is
      queued to send later. Reconnect to read the latest state and to post.
    </Alert>
  );
}

export default DiscussionOfflineBanner;
