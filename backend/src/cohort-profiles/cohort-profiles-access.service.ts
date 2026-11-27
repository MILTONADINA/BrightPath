import { Inject, Injectable } from '@nestjs/common';
import {
  COHORT_PROFILE_PLATFORM_CAPABILITIES,
  type CohortProfileCapability,
} from '../common/capabilities/cohort-profiles.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  type CohortProfilesCapabilityGrantPort,
} from './cohort-profiles-capability.port';

/**
 * Authorization for feature 08 (FR-009, INV-AUTHZ-001, INV-AUTHZ-025): the
 * tenant comes from the verified token, control-plane scope is never caller
 * selected, and no role label confers authority. Unknown and unauthorized
 * callers receive the same refusal, before any domain read.
 */
@Injectable()
export class CohortProfilesAccessService {
  constructor(
    @Inject(COHORT_PROFILE_CAPABILITY_GRANTS)
    private readonly grants: CohortProfilesCapabilityGrantPort,
  ) {}

  async requirePlatform(
    actorUserId: string,
    capability: CohortProfileCapability,
  ): Promise<void> {
    const granted =
      COHORT_PROFILE_PLATFORM_CAPABILITIES.has(capability) &&
      (await this.grants.platformGranted(actorUserId, capability));
    if (!granted) throw this.denied();
  }

  async requireTenant(
    tenantId: string,
    actorUserId: string,
    capability: CohortProfileCapability,
  ): Promise<void> {
    const granted =
      !COHORT_PROFILE_PLATFORM_CAPABILITIES.has(capability) &&
      (await this.grants.tenantGranted(tenantId, actorUserId, capability));
    if (!granted) throw this.denied();
  }

  private denied(): DomainException {
    return new DomainException(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
      'This operation is not granted to the caller.',
    );
  }
}
