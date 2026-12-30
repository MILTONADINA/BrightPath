import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { IctAdminScope } from '../services/ict-admin-capability.guard';
import { ictLeafPredicate } from '../services/ict-services.helper';
import type {
  IctIntegrationChangeResponseDto,
  IctIntegrationChangeReviewDto,
  IctIntegrationChangeState,
} from './ict-integration-changes.dto';

/** Response allowlist: opaque references and ids only, never a credential. */
export const ICT_CHANGE_SELECT = {
  id: true,
  organization_id: true,
  service_id: true,
  provider_account_ref: true,
  environment: true,
  configuration_ref: true,
  state: true,
  proposed_by: true,
  reviewed_by: true,
  reviewed_provider_account_ref: true,
  reviewed_environment: true,
  reviewer_evidence_ref: true,
  reviewed_at: true,
  applied_by: true,
  applied_at: true,
  provider_receipt_ref: true,
  version: true,
  created_at: true,
} as const satisfies Prisma.ict_integration_changesSelect;

export type IctChangeRow = Prisma.ict_integration_changesGetPayload<{
  select: typeof ICT_CHANGE_SELECT;
}>;

const iso = (value: Date | string | null): string | null =>
  value === null ? null : new Date(value).toISOString();

export function toIctChangeResponse(
  row: IctChangeRow,
): IctIntegrationChangeResponseDto {
  return {
    ...row,
    state: row.state as IctIntegrationChangeState,
    reviewed_at: iso(row.reviewed_at),
    applied_at: iso(row.applied_at),
    created_at: new Date(row.created_at).toISOString(),
  };
}

/** Tenant AND granted leaves AND (optionally) id, in one predicate. */
export function ictChangeScopeWhere(
  scope: IctAdminScope,
  id?: string,
): Prisma.ict_integration_changesWhereInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: ictLeafPredicate(scope),
    ...(id ? { id } : {}),
  };
}

export const reviewerRequired = () =>
  new DomainException(
    ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED,
    'An approving review by a reviewer other than the proposer, with reviewer evidence, is required.',
  );

export const staleBinding = (
  bindingClass: 'provider_account' | 'environment',
) =>
  new DomainException(
    ErrorCode.ICT_INTEGRATION_STALE_BINDING,
    'The provider account or environment no longer matches the reviewed binding.',
    { binding: bindingClass },
  );

export const stateConflict = () =>
  new DomainException(
    ErrorCode.ICT_VERSION_CONFLICT,
    'The change moved on since it was read. Reload and reapply.',
  );

/** Review: proposed only, reviewer <> proposer, binds exactly what it saw. */
export function assertReviewable(
  change: IctChangeRow,
  reviewerId: string,
  dto: IctIntegrationChangeReviewDto,
): void {
  if (change.state !== 'proposed' || change.version !== dto.version) {
    throw stateConflict();
  }
  if (change.proposed_by === reviewerId) throw reviewerRequired();
  if (dto.provider_account_ref !== change.provider_account_ref) {
    throw staleBinding('provider_account');
  }
  if (dto.environment !== change.environment) throw staleBinding('environment');
}

/** Current binding of the targeted service record (null = not bound). */
export interface IctServiceBinding {
  provider_account_ref: string | null;
  environment: string | null;
}

/**
 * Apply (BP-ICT-INTEGRATION-ADMIN-AC-001): refuse without an approving review
 * by a different reviewer with evidence; refuse as stale when the reviewed
 * binding differs from the proposal or from the service's CURRENT binding.
 */
export function assertApplicable(
  change: IctChangeRow,
  service: IctServiceBinding,
  version: number,
): void {
  if (change.state === 'rejected' || change.state === 'applied') {
    throw stateConflict();
  }
  if (
    change.state !== 'approved' ||
    !change.reviewed_by ||
    !change.reviewer_evidence_ref ||
    change.reviewed_by === change.proposed_by
  ) {
    throw reviewerRequired();
  }
  if (change.version !== version) throw stateConflict();
  if (
    change.reviewed_provider_account_ref !== change.provider_account_ref ||
    service.provider_account_ref !== change.provider_account_ref
  ) {
    throw staleBinding('provider_account');
  }
  if (
    change.reviewed_environment !== change.environment ||
    service.environment !== change.environment
  ) {
    throw staleBinding('environment');
  }
}

/** Audit payload for an integration-admin effect: opaque ids and state only. */
export function ictChangeAuditChanges(
  step: 'propose' | 'review' | 'apply',
  state: IctIntegrationChangeState,
  version: number,
  serviceId: string,
): Record<string, unknown> {
  return { step, state, version, service_id: serviceId };
}
