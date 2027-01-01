/**
 * Choose one approved, current offer addressed to this tenant (FR-006/FR-008).
 * Only presentable offers are listed; drafts, expired and other tenants'
 * offers are never offered as choices. Selecting an offer grants nothing: the
 * server decides on submit. Empty state uses the feature 36 copy.
 *
 * `source="activation"` reads the BP-SAAS-ACTIVATE-001 supporting read
 * (GET /platform/tenants/:tenantId/activation-offers, admitted by saas.activate);
 * `source="trial"` reads GET /platform/tenants/:tenantId/trial-offers,
 * admitted by saas.trial.start; the default reads the operator catalogue
 * (saas.catalog.manage).
 */
import Alert from '@mui/material/Alert';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import {
  offerReadFailure,
  NO_OFFER_COPY,
  ACTIVATION_OFFER_LIMIT,
  fetchActivationOffers,
  fetchTrialOffers,
  fetchOfferCatalogue,
  formatInstant,
  offerLabel,
  presentableOffers,
  type CommercialOffer,
} from './platform-lifecycle-shared';
import { isDenied } from '../lifecycle-screen-shared';

interface OfferChoiceFieldProps {
  id: string;
  tenantId: string;
  value: string;
  onChange: (offer: CommercialOffer | null) => void;
  requireTrialTerms?: boolean;
  disabled?: boolean;
  source?: 'catalogue' | 'activation' | 'trial';
}

export default function OfferChoiceField({
  id,
  tenantId,
  value,
  onChange,
  requireTrialTerms,
  disabled,
  source = 'catalogue',
}: OfferChoiceFieldProps) {
  const catalogue = useQuery({
    queryKey:
      source === 'catalogue'
        ? ['platform', 'commercial-offers', 'catalogue']
        : ['platform', 'tenants', tenantId, `${source}-offers`],
    retry: false,
    queryFn: () => {
      if (source === 'activation') return fetchActivationOffers(tenantId);
      return source === 'trial' ? fetchTrialOffers(tenantId) : fetchOfferCatalogue();
    },
  });

  if (catalogue.isLoading) {
    return <Skeleton variant="rounded" height={56} aria-label="Loading offers" />;
  }
  if (catalogue.isError) {
    return (
      <Alert severity={isDenied(catalogue.error) ? 'info' : 'error'}>
        {offerReadFailure(catalogue.error)}
      </Alert>
    );
  }

  const all = presentableOffers(catalogue.data?.offers ?? [], tenantId);
  const choices = requireTrialTerms
    ? all.filter((o) => o.trial_days !== null && o.trial_conversion !== null)
    : all;

  if (choices.length === 0) {
    return (
      <Alert severity="info" role="status">
        {NO_OFFER_COPY}
        {catalogue.data?.truncated
          ? source !== 'catalogue'
            ? ` Only the first ${ACTIVATION_OFFER_LIMIT} approved offers were checked.`
            : ' Only the first 500 catalogue entries were checked.'
          : ''}
      </Alert>
    );
  }

  return (
    <TextField
      select
      id={id}
      label="Approved offer"
      value={value}
      onChange={(event) => onChange(choices.find((o) => o.id === event.target.value) ?? null)}
      disabled={disabled}
      required
      fullWidth
      helperText={
        requireTrialTerms
          ? 'Only approved, current offers for this tenant that carry approved trial terms are listed.'
          : 'Only approved, current offers addressed to this tenant are listed.'
      }
    >
      {choices.map((offer) => (
        <MenuItem key={offer.id} value={offer.id}>
          {offerLabel(offer)}
          {requireTrialTerms && offer.trial_days !== null ? ` — ${offer.trial_days}-day trial` : ''}
          {source === 'activation'
            ? ` — entitlement ends ${formatInstant(offer.entitlement_ends_at)}`
            : ''}
        </MenuItem>
      ))}
    </TextField>
  );
}
