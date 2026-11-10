import { DomainException, ErrorCode } from '../common/errors';
import { TenantOfferAvailabilityDto } from './dto/tenant-offer-availability.dto';

/**
 * FR-006, FR-009, FR-012 (BP-SAAS-ACTIVATE-001, BP-SAAS-CATALOG-001,
 * BP-SAAS-TRIAL-001). Tenant-initiated activation has no terms until an
 * approved, versioned commercial offer exists; none is modelled in this
 * codebase. A free plan, a paid plan, a trial and a plan change are therefore
 * all refused, and the refusal happens before any ledger read or write. The
 * former hard-coded 30-day trial and direct zero-cost activation are removed.
 */
export function unapprovedActivationError(): DomainException {
  return new DomainException(
    ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE,
    'No approved offer is available for this tenant. Contact BrightPath.',
  );
}

/**
 * FR-009: absence of an approved offer is read as the explicit `unavailable`
 * state. It never reads plan_catalog, so no free or default plan can appear.
 */
export function unavailableOfferRead(): TenantOfferAvailabilityDto {
  return { state: 'unavailable', offers: [] };
}
