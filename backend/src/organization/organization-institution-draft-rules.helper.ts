import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { findMissingPolicyElements } from './organization-institution-policy-resolver.helper';
import {
  idempotencyConflict,
  versionConflict,
} from './organization-institutions-scope.helper';
import type { InstitutionModelDraftPolicyDto } from './dto/organization-institution-drafts.dto';

export function same<T extends { intent_digest: string }>(
  prior: T,
  digest: string,
): T {
  if (prior.intent_digest !== digest) {
    throw Object.assign(idempotencyConflict(), { provenNoEffect: true });
  }
  return prior;
}

export function expectBase(
  version: { version_no: number } | null,
  base: number,
): void {
  if ((version?.version_no ?? 0) !== base) {
    throw Object.assign(versionConflict(version?.version_no ?? null), {
      provenNoEffect: true,
    });
  }
}

/** A draft is complete and well windowed, or it is not saved. */
export function policyContent(dto: InstitutionModelDraftPolicyDto) {
  const missing = findMissingPolicyElements(
    dto as unknown as Record<string, Record<string, unknown>>,
  );
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.POLICY_INCOMPLETE,
      `Policy is incomplete: ${missing.join(', ')}`,
      { missing },
    );
  }
  const from = new Date(dto.effective_from);
  const to = dto.effective_to ? new Date(dto.effective_to) : null;
  if (to && to.getTime() <= from.getTime()) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_to must be after effective_from',
    );
  }
  return {
    effective_from: from,
    effective_to: to,
    age_of_majority_years: dto.age!.age_of_majority_years!,
    minor_requires_guardian: dto.guardian!.minor_requires_guardian!,
    adult_guardian_access: dto.guardian!.adult_guardian_access!,
    calendar_ref: dto.calendar!.calendar_ref!,
    timezone: dto.calendar!.timezone!,
    grading_scheme_ref: dto.grading!.grading_scheme_ref!,
    attendance_mode: dto.attendance!.attendance_mode!,
    notify_guardian_of_minor_absence:
      dto.attendance!.notify_guardian_of_minor_absence!,
  };
}
