import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { formatMinor, readSchoolOffer } from '@/lib/api/self-signup/school-offer-api';

/** The refusals that mean there is no offer to read here, not a failed read. */
function refusalText(error: unknown): string | null {
  const code = (error as { response?: { data?: { error?: { code?: unknown } } } } | null)
    ?.response?.data?.error?.code;
  if (code === 'RELEASE.OPERATION.DISABLED') return "This is not available in your school's release.";
  if (code === 'SCHOOL_OFFER_NOT_PERMITTED') return 'There is no sign-up offer for your account.';
  return null;
}

/** P8-61: the school's trial and the approved price, exactly as published. */
export default function SchoolOfferPage() {
  const offer = useQuery({
    queryKey: ['signup', 'school-offer'],
    queryFn: readSchoolOffer,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const refusal = offer.isError ? refusalText(offer.error) : null;
  const price = offer.data?.price;
  return (
    <Stack spacing={2} sx={{ maxWidth: 560, p: 3 }}>
      <Typography component="h1" variant="h5">School plan</Typography>
      {offer.isPending && <CircularProgress aria-label="Loading school plan" />}
      {refusal && <Alert severity="info">{refusal}</Alert>}
      {offer.isError && !refusal && (
        <Alert
          severity="error"
          action={<Button sx={{ minHeight: 48 }} onClick={() => void offer.refetch()}>Retry</Button>}
        >
          Could not load. Try again.
        </Alert>
      )}
      {offer.data && price && !offer.isError && (
        <Stack spacing={1}>
          <Typography>Free trial: {offer.data.trial_days} days.</Typography>
          <Typography>
            {formatMinor(price.unit_minor, price.currency)} per active student per {price.period}, paid in advance.
          </Typography>
          <Typography>
            Minimum per {price.period}: {formatMinor(price.minimum_minor, price.currency)}.
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}
