/**
 * Feature 96 FR-016: the members a fee run bills. Year and grade come from
 * stored facts (the membership's calendar version and the linked section's
 * class); a term run takes a membership that began by the term's end.
 */
import { membershipRoster } from './membership-roster.helper';
import { hasMembershipStore, type MembershipReader } from './membership-store';

export interface FeeCohortScope {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
  /** Null: every grade. */
  gradeLevelId: string | null;
  termId: string | null;
}

export async function feeRoster(
  db: MembershipReader,
  scope: FeeCohortScope,
  learnerIds?: readonly string[],
) {
  let termEnd: Date | null = null;
  if (scope.termId && hasMembershipStore(db)) {
    const term = await db.terms.findFirst({
      where: {
        id: scope.termId,
        tenant_id: scope.tenantId,
        academic_year_id: scope.academicYearId,
      },
      select: { end_date: true },
    });
    termEnd = term?.end_date ?? null;
  }
  return membershipRoster(
    db,
    {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      ...(learnerIds ? { learnerIds } : {}),
    },
    (m) =>
      m.academicYearId === scope.academicYearId &&
      (scope.gradeLevelId === null || m.gradeLevelId === scope.gradeLevelId) &&
      (!scope.termId || (termEnd !== null && m.effectiveFrom <= termEnd)),
  );
}

/**
 * One billable membership id per learner. Memberships in the same section are
 * one placement; different sections are ambiguous and give null, as two legacy
 * rows do.
 */
export function billableMemberships(
  placed: readonly {
    learnerId: string;
    membershipId: string;
    classSectionId: string;
  }[],
): Map<string, string | null> {
  const bySection = new Map<string, Map<string, string>>();
  for (const m of [...placed].sort((a, b) =>
    a.membershipId.localeCompare(b.membershipId),
  )) {
    const sections = bySection.get(m.learnerId) ?? new Map<string, string>();
    if (!sections.has(m.classSectionId)) {
      sections.set(m.classSectionId, m.membershipId);
    }
    bySection.set(m.learnerId, sections);
  }
  return new Map(
    [...bySection].map(([learnerId, sections]) => [
      learnerId,
      sections.size === 1 ? [...sections.values()][0] : null,
    ]),
  );
}
