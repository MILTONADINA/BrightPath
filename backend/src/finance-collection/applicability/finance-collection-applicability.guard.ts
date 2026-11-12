import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { financeCollectionApplicabilityDecision } from './finance-collection-applicability.register';

export const FINANCE_COLLECTION_REQUIREMENT_KEY =
  'financeCollectionRequirement';

/** Names the one feature-19 requirement row a handler serves. */
export const FinanceCollectionRequirement = (requirementId: string) =>
  SetMetadata(FINANCE_COLLECTION_REQUIREMENT_KEY, requirementId);

/**
 * FR-008 / FR-005: a handler whose requirement row still carries a PENDING
 * global-acceptance cell, is unknown to the registers, or declares no row is
 * refused before any domain read, in every runtime environment. The refusal is
 * the single registered disabled-operation response the cross-spec API
 * conventions name today (503 RELEASE_AUTHORITY_UNAVAILABLE); clients
 * discriminate by `code`. The log line carries the row id and refusal class
 * only, never a tenant, actor or resource identifier.
 */
@Injectable()
export class FinanceCollectionApplicabilityGuard implements CanActivate {
  private readonly logger = new Logger('finance.applicability.denied');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requirementId = this.reflector.getAllAndOverride<string | undefined>(
      FINANCE_COLLECTION_REQUIREMENT_KEY,
      [context.getHandler(), context.getClass()],
    );
    const decision = requirementId
      ? financeCollectionApplicabilityDecision(requirementId)
      : null;
    if (decision?.activatable === true) return true;
    this.logger.warn(
      `denied requirement=${requirementId ?? 'undeclared'} refusal=${decision?.refusal ?? 'UNDECLARED'}`,
    );
    throw new ServiceUnavailableException({
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
      message: 'This operation is not enabled for this school.',
    });
  }
}
