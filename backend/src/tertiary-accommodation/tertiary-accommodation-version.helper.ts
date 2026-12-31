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
): Promise<PublishedVersion & { currency: string; termId: string }> {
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
        select: { academic_year_id: true, start_date: true },
      })
    : null;
  if (semester?.academic_year_id !== version.academicYearId) {
    throw outOfScope('The fee-policy version is for another academic year.');
  }
  const termId = await billingTerm(tx, actor.tenantId, semester);
  return { ...version, currency, termId };
}

/** The term holding the semester's first day: the period the batch bills. */
async function billingTerm(
  tx: Prisma.TransactionClient,
  tenantId: string,
  semester: { academic_year_id: string; start_date: Date },
): Promise<string> {
  const terms = await tx.terms.findMany({
    where: {
      tenant_id: tenantId,
      academic_year_id: semester.academic_year_id,
    },
    orderBy: { start_date: 'asc' },
    take: 50,
  });
  const day = semester.start_date.getTime();
  const term = terms.find(
    (t) => t.start_date.getTime() <= day && day <= t.end_date.getTime(),
  );
  if (!term) {
    throw outOfScope(
      'No term of the academic year covers the semester, so the charge has no billing period.',
    );
  }
  return term.id;
}
