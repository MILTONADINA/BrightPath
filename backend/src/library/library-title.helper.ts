import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  deriveTitleAvailability,
  planTitleRevision,
} from '../common/graph-library-policy-helper';
import { toCursorPage } from '../common/keyset-pagination.helper';
import { libraryCursorArgs } from './library-cursor-scope.helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
  resolveLibraryWriteOrganization,
} from './library-organization-scope.helper';
import type {
  CreateLibraryTitleDto,
  ListLibraryTitlesQueryDto,
  ReviseLibraryTitleDto,
} from './dto/library.dto';
import {
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
  LibraryActor,
  LibraryClient,
  appendLibraryAudit,
  assertLibraryActor,
  libraryLost,
  libraryNotFound,
  libraryOk,
  runLibraryIntent,
} from './library-core.helper';
import {
  readTitleAvailability,
  viewLibraryTitle,
} from './library-views.helper';

// ---------------------------------------------------------------------------
// Titles (BP-LIBRARY-CATALOGUE-001): bibliographic fields only.
// ---------------------------------------------------------------------------

function titleNotFound(): NotFoundException {
  return new NotFoundException('Title not found');
}

function readTitle(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_titles.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw titleNotFound();
    return viewLibraryTitle(row);
  });
}

export function createLibraryTitle(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: CreateLibraryTitleDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const organizationId = await resolveLibraryWriteOrganization(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.catalogue.write',
      dto.organization_id,
    );
    const { intent_id, organization_id: _requested, ...fields } = dto;
    const ctx = { actor, organizationId, intentId: intent_id };
    return runLibraryIntent(
      prisma,
      { ...ctx, operation: 'library.title.create', input: fields },
      async (tx) => {
        const row = await tx.library_titles.create({
          data: {
            ...fields,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            created_by: actor.userId,
            updated_by: actor.userId,
          },
        });
        await appendLibraryAudit(
          tx,
          ctx,
          'library.title.revised',
          'library_title',
          row.id,
          { change: 'created' },
        );
        return libraryOk(viewLibraryTitle(row), row.id);
      },
      (client, id) => readTitle(client, actor.tenantId, organizationId, id),
    );
  });
}

export function reviseLibraryTitle(
  prisma: PrismaService,
  actor: LibraryActor,
  titleId: string,
  dto: ReviseLibraryTitleDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.catalogue.write',
    );
    const found = await prisma.library_titles.findFirst({
      where: {
        id: titleId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_titlesWhereInput>(scope),
      },
      select: { id: true, organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.title.revise', actor, 'Title not found');
    }
    const { intent_id, expected_version, ...patch } = dto;
    const plan = planTitleRevision(patch);
    if (!plan.ok) {
      throw new BadRequestException({
        code: `LIBRARY.TITLE.${plan.reason}`,
        message: 'A title revision may change bibliographic fields only.',
        forbidden: plan.forbidden,
      });
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: intent_id };
    const data: Prisma.library_titlesUpdateManyMutationInput = {};
    for (const field of plan.fields) {
      (data as Record<string, unknown>)[field] = (
        patch as Record<string, unknown>
      )[field];
    }
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.title.revise',
        input: { titleId, expected_version, patch },
      },
      async (tx) => {
        // Writes bibliographic columns of ONE library_titles row; no copy,
        // licence, loan or reservation row is touched (FR-011).
        const moved = await tx.library_titles.updateMany({
          where: {
            id: titleId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            version: expected_version,
          },
          data: {
            ...data,
            version: { increment: 1 },
            updated_by: actor.userId,
            updated_at: new Date(),
          },
        });
        if (moved.count === 0) {
          return libraryLost(
            'LIBRARY.TITLE.VERSION_STALE',
            'This title changed since you opened it. Reload it and apply your edit again.',
          );
        }
        await appendLibraryAudit(
          tx,
          ctx,
          'library.title.revised',
          'library_title',
          titleId,
          { change: 'revised' },
        );
        return libraryOk(
          await readTitle(tx, actor.tenantId, organizationId, titleId),
          titleId,
        );
      },
      (client, id) => readTitle(client, actor.tenantId, organizationId, id),
    );
  });
}

/** Cursor-paged catalogue with availability derived from copy custody states. */
export function listLibraryTitles(
  prisma: PrismaService,
  actor: LibraryActor,
  query: ListLibraryTitlesQueryDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.reserve',
    );
    const limit = query.limit ?? 25;
    const search = query.search?.trim();
    const where: Prisma.library_titlesWhereInput = {
      tenant_id: actor.tenantId,
      ...libraryRecordScopeWhere<Prisma.library_titlesWhereInput>(scope),
      ...(query.category ? { category: query.category } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { author: { contains: search, mode: 'insensitive' } },
              { isbn: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    // The page's own predicate also bounds the cursor row.
    const cursorArgs = await libraryCursorArgs(query.cursor, (id) =>
      prisma.library_titles.count({ where: { ...where, id } }),
    );
    const rows = await prisma.library_titles.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...cursorArgs,
    });
    const total = await prisma.library_titles.count({ where });
    const page = toCursorPage(rows, limit, total);
    const availability = await readTitleAvailability(
      prisma,
      actor.tenantId,
      libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      page.data.map((row) => row.id),
    );
    const toView = (row: (typeof rows)[number]) => {
      const derived = availability.get(row.id) ?? deriveTitleAvailability({});
      return {
        ...viewLibraryTitle(row),
        availability: {
          available: derived.available,
          reserved: derived.reserved,
          on_loan: derived.onLoan,
          lost: derived.lost,
          retired: derived.retired,
          circulating: derived.circulating,
        },
      };
    };
    return {
      success: true as const,
      data: page.data.map(toView),
      meta: page.meta,
    };
  });
}
