/**
 * Offer, reservation and response status (FR-005 to FR-007). Status is text,
 * never colour alone. Indeterminate combinations read "Pending, not admitted";
 * an accepted offer still reads "Not enrolled". The school-local deadline is a
 * calendar date shown with the school timezone; it is never re-zoned to the device.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { AdmissionsApplicationReadModel } from '@/lib/api/admissions-api';
import { ADMISSIONS_MESSAGES, displayStateLabel, formatInstant, formatLocalDate } from './admissions-messages';

const RESERVATION_LABELS: Record<string, string> = {
  RESERVED: 'Reserved (place held)',
  RELEASED: 'Released (place returned)',
  EXPIRED: 'Expired (place returned)',
};

export function OfferStatusPanel({ app }: { app: AdmissionsApplicationReadModel }) {
  const offer = app.current_offer;
  const tz = app.school_timezone ?? null;
  const reservation = app.capacity_reservation;
  const response = app.offer_response;
  return (
    <Box component="section" aria-labelledby="admissions-offer-status-heading" sx={{ mb: 3 }}>
      <Typography id="admissions-offer-status-heading" variant="h5" component="h2" gutterBottom>
        Current status
      </Typography>
      <Box role="status" aria-live="polite" sx={{ mb: 2 }}>
        {app.display_state === 'PENDING_NOT_ADMITTED' ? (
          <Alert severity="info" data-testid="admissions-pending-not-admitted">
            <strong>{ADMISSIONS_MESSAGES.pendingNotAdmitted}.</strong> The outcome is not final yet.
          </Alert>
        ) : app.display_state === 'OFFER_EXPIRED' ? (
          <Alert severity="warning">{ADMISSIONS_MESSAGES.offerExpired}</Alert>
        ) : app.display_state === 'OFFER_ACCEPTED_NOT_ENROLLED' ? (
          <Alert severity="info">{ADMISSIONS_MESSAGES.acceptedNotEnrolled}</Alert>
        ) : offer && offer.offer_state === 'ISSUED' ? (
          <Alert severity="info">{ADMISSIONS_MESSAGES.offerStatus}</Alert>
        ) : (
          <Typography>Status: {displayStateLabel(app.display_state)}</Typography>
        )}
      </Box>
      <Typography>Application version: {app.version}</Typography>
      <Typography>
        Decision: {app.decision ? `${app.decision.outcome} (version ${app.decision.decision_version})` : 'none yet'}
      </Typography>
      {offer ? (
        <>
          <Typography>
            Current offer: version {offer.offer_version}, terms {offer.terms_version}, state {offer.offer_state}
          </Typography>
          <Typography data-testid="admissions-local-deadline">
            School-local deadline: {formatLocalDate(offer.local_deadline)} (
            {tz ? `school timezone ${tz}` : ADMISSIONS_MESSAGES.noTimezone})
          </Typography>
          <Typography>Offer expires at: {formatInstant(offer.expires_at, tz)}</Typography>
        </>
      ) : (
        <Typography>No offer has been issued.</Typography>
      )}
      <Typography data-testid="admissions-reservation-state">
        Capacity reservation:{' '}
        {reservation
          ? `${RESERVATION_LABELS[reservation.state] ?? reservation.state}${
              reservation.state === 'RESERVED' ? `, held until ${formatInstant(reservation.expires_at, tz)}` : ''
            }${reservation.released_at ? `, released ${formatInstant(reservation.released_at, tz)}` : ''}`
          : 'none'}
      </Typography>
      <Typography data-testid="admissions-response-status">
        Response:{' '}
        {response
          ? `${response.response} to offer version ${response.offer_version} on ${formatInstant(response.created_at, tz)} (capacity ${response.capacity_outcome})`
          : 'no response recorded'}
      </Typography>
    </Box>
  );
}

export function OfferHistory({ app }: { app: AdmissionsApplicationReadModel }) {
  const tz = app.school_timezone ?? null;
  if (app.offer_history.length === 0) return null;
  return (
    <Box component="section" aria-labelledby="admissions-offer-history-heading" sx={{ mb: 3, overflowX: 'auto' }}>
      <Typography id="admissions-offer-history-heading" variant="h6" component="h3" gutterBottom>
        Offer history (newest first)
      </Typography>
      <Table size="small" aria-labelledby="admissions-offer-history-heading">
        <TableHead>
          <TableRow>
            <TableCell>Version</TableCell>
            <TableCell>State</TableCell>
            <TableCell>Terms</TableCell>
            <TableCell>School-local deadline</TableCell>
            <TableCell>Issued</TableCell>
            <TableCell>Superseded or expired</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {app.offer_history.map((o) => (
            <TableRow key={o.id}>
              <TableCell>{o.offer_version}</TableCell>
              <TableCell>{o.offer_state}</TableCell>
              <TableCell>{o.terms_version}</TableCell>
              <TableCell>{formatLocalDate(o.local_deadline)}</TableCell>
              <TableCell>{formatInstant(o.created_at, tz)}</TableCell>
              <TableCell>
                {o.superseded_at
                  ? `Superseded ${formatInstant(o.superseded_at, tz)}`
                  : o.expired_at ? `Expired ${formatInstant(o.expired_at, tz)}` : 'Current'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
