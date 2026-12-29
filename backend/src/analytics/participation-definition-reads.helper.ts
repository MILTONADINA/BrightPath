import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { createdAtCursorArgs } from '../common/keyset-pagination.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { keysetPage, keysetWindow } from './analytics-keyset-page.helper';
import { IndicatorScope } from './participation-indicators.service';
import {
  DefinitionPageQuery,
  ListedDefinitionDraft,
  ListedDefinitionVersion,
} from './participation-definition-lifecycle.helper';
import {
  definitionLeaf,
  toDefinitionDraft,
} from './participation-definition-persistence.helper';

const DEFAULT_PAGE = 25;
const OLDEST_FIRST = [{ created_at: 'asc' as const }, { id: 'asc' as const }];

/** FR-017: the selected school must be one of the principal's tenant. */
export async function assertSchoolOfTenant(
  prisma: PrismaService,
  scope: IndicatorScope,
): Promise<void> {
  const school = await prisma.schools.findFirst({
    where: definitionLeaf(scope),
    select: { organization_id: true },
  });
  if (!school) {
    throw new NotFoundException({
      code: 'INDICATOR.DEFINITION.SCHOOL_NOT_FOUND',
    });
  }
}

export async function listDefinitionDrafts(
  prisma: PrismaService,
  scope: IndicatorScope,
  query: DefinitionPageQuery,
) {
  const leaf = definitionLeaf(scope);
  const { limit, cursor, take } = keysetWindow({
    ...query,
    limit: query.limit ?? DEFAULT_PAGE,
  });
  await assertScopedUuidPaginationAnchor(cursor, (id) =>
    prisma.participation_definition_drafts.findFirst({
      where: { ...leaf, id },
      select: { id: true },
    }),
  );
  const rows = await prisma.participation_definition_drafts.findMany({
    where: leaf,
    orderBy: OLDEST_FIRST,
    take,
    ...createdAtCursorArgs(cursor),
  });
  const receipts = await prisma.participation_definition_publications.findMany({
    where: { ...leaf, id: { in: rows.map((row) => row.id) } },
    select: { id: true },
    take: rows.length,
  });
  const published = new Set(receipts.map((receipt) => receipt.id));
  return keysetPage(rows, limit, (row): ListedDefinitionDraft => ({
    ...toDefinitionDraft(row),
    status: published.has(row.id) ? 'PUBLISHED' : 'DRAFT',
  }));
}

export async function listDefinitionVersions(
  prisma: PrismaService,
  scope: IndicatorScope,
  query: DefinitionPageQuery,
) {
  const where = { ...definitionLeaf(scope), approved_by: { not: null } };
  const { limit, cursor, take } = keysetWindow({
    ...query,
    limit: query.limit ?? DEFAULT_PAGE,
  });
  await assertScopedUuidPaginationAnchor(cursor, (id) =>
    prisma.participation_indicator_definitions.findFirst({
      where: { ...where, id },
      select: { id: true },
    }),
  );
  const rows = await prisma.participation_indicator_definitions.findMany({
    where,
    orderBy: OLDEST_FIRST,
    take,
    ...createdAtCursorArgs(cursor),
  });
  return keysetPage(rows, limit, (row): ListedDefinitionVersion => {
    const inputs = Array.isArray(row.inputs) ? row.inputs : [];
    return {
      definitionId: row.id,
      code: row.code,
      version: row.version_no,
      inputs: inputs.filter((v): v is string => typeof v === 'string'),
      windowDays: row.window_days,
      formulaRef: row.formula_ref,
      permittedUse: row.permitted_use,
      approvedBy: row.approved_by,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
    };
  });
}
