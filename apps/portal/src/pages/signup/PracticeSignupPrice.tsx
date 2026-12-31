import { Alert, Box, Button, Typography } from '@mui/material';
import type { SignupPrice } from '@/lib/api/self-signup/contract';
import { formatMinor } from '@/lib/api/self-signup/school-offer-api';

/** The server's published price for the typed country. Nothing is computed. */
export function PracticeSignupPrice({ price, country, busy, onRetry }: {
  price: SignupPrice;
  country: string;
  busy: boolean;
  onRetry: () => void;
}) {
  if (price.status === 'unreadable') {
    return <Alert severity="error" action={
      <Button sx={{ minHeight: 48 }} aria-label="Retry price" disabled={busy} onClick={onRetry}>Retry</Button>
    }>Could not load. Try again.</Alert>;
  }
  if (price.status === 'unpublished') return <Alert severity="info">No price is published yet.</Alert>;
  const code = country.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return <Typography>Enter your country code to see the price.</Typography>;
  const region = Object.prototype.hasOwnProperty.call(price.countries, code) ? price.countries[code] : undefined;
  const row = region ? price.regions[region] : undefined;
  if (!row) return <Alert severity="info">No published price covers this country.</Alert>;
  return <Box aria-live="polite">
    <Typography>{formatMinor(row.unit_minor, row.currency)} per active student each {row.period}.</Typography>
    <Typography>Minimum {formatMinor(row.minimum_minor, row.currency)} each {row.period}.</Typography>
    <Typography>Free trial: {price.trial_days} days.</Typography>
  </Box>;
}
