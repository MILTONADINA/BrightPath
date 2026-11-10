import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  PROGRESS_AUDIENCES,
  type ProgressAudience,
} from './dto/university-research-progress.dto';
import type { ProgressRule } from './research-ethics-progress.helper';

/** The school predicate for a tenant-scoped read: none for tenant-wide authority. */
export function researchSchoolWhere(
  scope: ActorOrganizationScope,
): Record<string, unknown> {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** Digest of a check-in as the intent first carried it; a replay must match it. */
export function progressDigest(projectId: string, summary: string): string {
  return createHash('sha256')
    .update(JSON.stringify([projectId, summary]))
    .digest('hex');
}

export function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_INTENT_CONFLICT,
    'This intent was already used for a different progress record',
  );
}

function isProgressAudience(value: string): value is ProgressAudience {
  return (PROGRESS_AUDIENCES as readonly string[]).includes(value);
}

/**
 * Projects a stored rule onto the pure evaluator's shape. The database check
 * already limits audiences to the closed set; an unknown value is dropped here
 * rather than trusted.
 */
export function toProgressRule(rule: {
  version: number;
  frequency_days: number;
  minimum_audience: string[];
}): ProgressRule {
  return {
    version: String(rule.version),
    frequencyDays: rule.frequency_days,
    minimumAudience: rule.minimum_audience.filter(isProgressAudience),
  };
}
