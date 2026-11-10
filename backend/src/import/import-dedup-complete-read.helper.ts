import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { importOrganizationRecordWhere } from './import-organization-scope.helper';

const PAGE_SIZE = 1000;

export interface NameDobCandidate {
  id: string;
  first_name: string;
  middle_name: string | null;
  last_name: string | null;
}

/** Exhaust DOB candidates before applying the normalized-name comparison. */
export async function loadAllNameDobCandidates(
  prisma: PrismaService,
  tenantId: string,
  organizationScope: ActorOrganizationScope,
  dateOfBirth: Date,
): Promise<NameDobCandidate[]> {
  const candidates: NameDobCandidate[] = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: NameDobCandidate[] = await prisma.students.findMany({
      // INV-TRUTH-004: normalized full-name matching cannot be expressed by
      // this Prisma query, so every stable DOB page must be exhausted first.
      where: {
        tenant_id: tenantId,
        ...importOrganizationRecordWhere(organizationScope),
        date_of_birth: dateOfBirth,
        deleted_at: null,
      },
      select: {
        id: true,
        first_name: true,
        middle_name: true,
        last_name: true,
      },
      ...createdAtCursorArgs(cursor),
      orderBy: { id: 'asc' },
      take: PAGE_SIZE,
    });
    assertMaterializationWithinLimit(
      candidates.length,
      page.length,
      'student import de-duplication candidates',
    );
    candidates.push(...page);
    if (page.length < PAGE_SIZE) return candidates;
    cursor = { id: page[page.length - 1].id };
  }
}
