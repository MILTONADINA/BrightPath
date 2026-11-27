/**
 * Offer / waitlist panel (feature 84, FR-003, FR-006, US-84.5). Offer
 * countdown in SCHOOL local time announced via aria-live=polite, the offer
 * version and response history, and waitlist positions (staff only: the
 * waitlist route is granted to the waitlist capability alone). The countdown
 * ticks once a minute from the server clock; data is never refetched faster
 * than every 60 s.
 */
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  MIN_REFRESH_MS,
  admissionsKeys,
  fetchCaseWaitlist,
  fetchOffer,
  httpStatus,
  isDenied,
  remainingText,
  schoolLocalTime,
  type WaitlistPosition,
} from './admissions-api';
import {
  AdmissionStatusChip,
  DeniedState,
  EmptyState,
  LoadingRows,
  RetryError,
} from './AdmissionStates';

const RESPONSE_LABEL: Record<string, string> = {
  ACCEPT: 'Accepted',
  DECLINE: 'Declined',
  REQUEST_CORRECTION: 'Correction requested',
};

/** Wall clock aligned to the server: one tick per minute (low data, low noise). */
function useServerNow(serverNow: string | undefined): number {
  const skew = useMemo(
    () => (serverNow ? new Date(serverNow).getTime() - Date.now() : 0),
    [serverNow],
  );
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    setNow(Date.now() + skew);
    const timer = window.setInterval(() => setNow(Date.now() + skew), 60_000);
    return () => window.clearInterval(timer);
  }, [skew]);
  return now;
}

interface Props {
  organizationId: string;
  caseId: string;
}

export function OfferWaitlistPanel({ organizationId, caseId }: Props) {
  const offer = useQuery({
    queryKey: admissionsKeys.offer(organizationId, caseId),
    queryFn: () => fetchOffer(organizationId, caseId),
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: (count, error) => !isDenied(error) && httpStatus(error) !== 404 && count < 2,
  });
  const waitlist = useQuery({
    queryKey: admissionsKeys.waitlist(organizationId, caseId),
    queryFn: () => fetchCaseWaitlist(organizationId, caseId),
    staleTime: MIN_REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: (count, error) => !isDenied(error) && count < 2,
  });
  const now = useServerNow(offer.data?.server_now);

  const expiresAt = offer.data?.current.offer_expires_at ?? null;
  const remaining = expiresAt ? new Date(expiresAt).getTime() - now : null;

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Offer and waitlist
        </Typography>

        {offer.isLoading ? (
          <LoadingRows label="Loading offer" />
        ) : offer.isError ? (
          httpStatus(offer.error) === 404 ? (
            <EmptyState message="No offer has been issued for this application." />
          ) : isDenied(offer.error) ? (
            <DeniedState message="You do not have access to offers." />
          ) : (
            <RetryError message="The offer could not be loaded." onRetry={() => void offer.refetch()} />
          )
        ) : offer.data ? (
          <Box>
            <Typography variant="body2">
              Offer version {offer.data.current.offer_version}, notice {offer.data.current.notice_ref}
            </Typography>
            {expiresAt ? (
              <>
                <Typography variant="body2">
                  Expires {schoolLocalTime(expiresAt, offer.data.school_timezone)} (school time)
                </Typography>
                <Typography role="status" aria-live="polite" aria-atomic="true" sx={{ fontWeight: 600 }}>
                  {offer.data.expired ? 'This offer has expired.' : remainingText(remaining ?? 0)}
                </Typography>
              </>
            ) : (
              <Typography variant="body2">This offer has no expiry.</Typography>
            )}
            <Typography variant="body2">
              Appeal window until{' '}
              {schoolLocalTime(offer.data.current.appeal_until, offer.data.school_timezone)}
            </Typography>
            <Typography variant="subtitle2" component="h3" sx={{ mt: 2 }}>
              Response history
            </Typography>
            {offer.data.responses.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No response recorded.
              </Typography>
            ) : (
              <List dense aria-label="Offer response history">
                {offer.data.responses.map((r) => (
                  <ListItem key={r.id} disableGutters>
                    <ListItemText
                      primary={RESPONSE_LABEL[r.response] ?? r.response}
                      secondary={schoolLocalTime(r.responded_at, offer.data.school_timezone)}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Box>
        ) : null}

        <Typography variant="subtitle2" component="h3">
          Waitlist position
        </Typography>
        {waitlist.isLoading ? (
          <LoadingRows label="Loading waitlist" />
        ) : waitlist.isError ? (
          isDenied(waitlist.error) ? (
            <DeniedState message="Waitlist positions are visible to waitlist staff only." />
          ) : (
            <RetryError
              message="The waitlist could not be loaded."
              onRetry={() => void waitlist.refetch()}
            />
          )
        ) : !waitlist.data || waitlist.data.positions.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Not on a waitlist.
          </Typography>
        ) : (
          <List dense aria-label="Waitlist positions">
            {waitlist.data.positions.map((p) => (
              <WaitlistRow key={p.id} position={p} timeZone={waitlist.data.school_timezone} />
            ))}
          </List>
        )}
      </Stack>
    </Paper>
  );
}

function WaitlistRow({ position, timeZone }: { position: WaitlistPosition; timeZone: string }) {
  const offer = position.latest_offer;
  return (
    <ListItem disableGutters sx={{ display: 'block' }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography variant="body2">Priority rank {position.priority_rank}</Typography>
        <AdmissionStatusChip family="waitlist" value={position.state} />
      </Stack>
      {offer && (
        <Box sx={{ pl: 2, mt: 0.5 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="body2">Waitlist offer</Typography>
            <AdmissionStatusChip family="waitlist" value={offer.state} />
          </Stack>
          <Typography variant="body2">
            Expires {schoolLocalTime(offer.expires_at, timeZone)} (school time)
          </Typography>
          {offer.response_history.map((event, index) => (
            <Typography key={`${event.event}-${index}`} variant="caption" component="p">
              {event.event}: {schoolLocalTime(event.at, timeZone)}
            </Typography>
          ))}
        </Box>
      )}
    </ListItem>
  );
}
