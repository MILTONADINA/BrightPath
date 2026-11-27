import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { operationDisabled } from '../../identity/identity-requirement-gate';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../../release-authority/staging-boot-policy.loader';
import { financeCollectionReleaseDecision } from './finance-collection-release-admission.helper';

export const FINANCE_COLLECTION_REQUIREMENT_KEY =
  'financeCollectionRequirement';

/** Names the one feature-19 requirement row a handler serves. */
export const FinanceCollectionRequirement = (requirementId: string) =>
  SetMetadata(FINANCE_COLLECTION_REQUIREMENT_KEY, requirementId);

/**
 * FR-008 / FR-005: a handler whose requirement row still carries a PENDING
 * global-acceptance cell, is unknown to the registers, or declares no row is
 * refused before any domain read, in every runtime environment. The refusal is
 * the single registered disabled-operation response (O-53-4 / DC-5: 404
 * `RELEASE.OPERATION.DISABLED`); 503 `RELEASE.AUTHORITY.UNAVAILABLE` is the
 * authority-outage response owned by the global release-admission gate
 * (`ReleaseAuthorityGate.deny`), never a disposition of a row.
 *
 * E9 (ADR-007 section 2a, INV-AUTHZ-045): when this process booted under a
 * locally signed staging boot policy, the resolved admission set may satisfy
 * the row's PENDING cells. The overrides exist only inside
 * RELEASE_ADMISSION_SET, which the provider resolves to the frozen empty set
 * in production, so the production decision is unchanged. The log line carries
 * the row id and refusal class only, never a tenant, actor or resource id.
 */
@Injectable()
export class FinanceCollectionApplicabilityGuard implements CanActivate {
  private readonly logger = new Logger('finance.applicability.denied');

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requirementId = this.reflector.getAllAndOverride<string | undefined>(
      FINANCE_COLLECTION_REQUIREMENT_KEY,
      [context.getHandler(), context.getClass()],
    );
    const decision = requirementId
      ? financeCollectionReleaseDecision(requirementId, this.release.finance)
      : null;
    if (decision?.activatable === true) return true;
    this.logger.warn(
      `denied requirement=${requirementId ?? 'undeclared'} refusal=${decision?.refusal ?? 'UNDECLARED'}`,
    );
    throw operationDisabled();
  }
}
