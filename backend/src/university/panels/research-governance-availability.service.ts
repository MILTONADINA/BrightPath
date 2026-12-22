import { Injectable, ServiceUnavailableException } from '@nestjs/common';

/**
 * J016/J017, university decision page Q3: the issuer ceremony is owner-gated.
 * These are explicit refusals, not panel appointments or capability grants.
 * Do not substitute office rank or research.grant.issue for that authority.
 * Shared route/screen wiring belongs to the integration owner.
 */
@Injectable()
export class ResearchGovernanceAvailabilityService {
  panelAvailability() {
    return {
      status: 'not_available',
      code: 'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
      message:
        'Panel appointment and ending are not available until the institution names its independent research panel appointer through an approved issuer ceremony.',
    };
  }

  requirePanelLifecycle(): never {
    throw new ServiceUnavailableException(this.panelAvailability());
  }

  capabilityAvailability() {
    return {
      status: 'not_available',
      code: 'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
      message:
        'Research capability issuance and revocation are not available until an independently authorized institution issuer and its bootstrap and delegation ceremony are approved.',
    };
  }

  requireCapabilityLifecycle(): never {
    throw new ServiceUnavailableException(this.capabilityAvailability());
  }
}
