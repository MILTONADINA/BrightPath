/**
 * The published fee-policy version an accommodation charge may use (feature 06
 * FR-016, O81): accommodation lines and nothing else, every grade, an explicit
 * currency and the semester's academic year. No amount, currency or category
 * is defaulted.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  loadPublishedVersion,
  type PublishedVersion,
} from '../finance-collection/obligations/finance-obligation-capture.helper';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import { ACCOMMODATION_FEE_CATEGORY } from './tertiary-accommodation-invoice.helper';

const outOfScope = (message: string) =>
  new DomainException(ErrorCode.FINANCE_SCOPE_INVALID, message);

const isAccommodationLine = (line: Prisma.JsonValue): boolean =>
  typeof line === 'object' &&
  line !== null &&
  !Array.isArray(line) &&
  line.category === ACCOMMODATION_FEE_CATEGORY;

export async function accommodationVersion(
  tx: Prisma.TransactionClient,
  actor: AccommodationActor,
  schoolId: string,
  versionId: string,
  semesterId: string | null,
): Promise<PublishedVersion & { currency: string }> {
  const version = await loadPublishedVersion(
    tx,
    actor.tenantId,
    { tenantWide: false, organizationIds: [schoolId] },
    versionId,
  );
  // The frozen category is not part of the loader's projection.
  const frozen = await tx.fee_policy_versions.findFirst({
    where: { id: version.id, tenant_id: actor.tenantId },
    select: { lines: true },
  });
  const lines = Array.isArray(frozen?.lines) ? frozen.lines : [];
  if (lines.length === 0 || !lines.every(isAccommodationLine)) {
    throw outOfScope('The fee-policy version is not an accommodation fee.');
  }
  if (!version.cohortAllGrades) {
    throw outOfScope('An accommodation fee applies to all grades.');
  }
  const { currency } = version;
  if (!currency) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_UNRESOLVED,
      'The fee-policy version has no explicit currency',
    );
  }
  const semester = semesterId
    ? await tx.semesters.findFirst({
        where: { id: semesterId, tenant_id: actor.tenantId },
        select: { academic_year_id: true },
      })
    : null;
  if (semester?.academic_year_id !== version.academicYearId) {
    throw outOfScope('The fee-policy version is for another academic year.');
  }
  return { ...version, currency };
}
