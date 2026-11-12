import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateLibraryTitleDto,
  UpdateLibraryTitleDto,
} from './dto/library-title.dto';
import { auditLibraryMutation } from './library-audit.helper';
import {
  assertLibraryBookOrganization,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import { listLibraryTitlesPage } from './library-list-pages.helper';
import { withDerivedAvailability } from './library-title-availability.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

/**
 * US-23.1 / BP-LIBRARY-CATALOGUE-001 (FR-011). A title is a bibliographic record
 * only. Every write here touches library_titles and its audit row, nothing else:
 * no library_books copy row, no counter, no licence, loan or reservation. Those
 * records keep referencing the same title id after an edit.
 */
@Injectable()
export class LibraryTitlesService {
  constructor(private prisma: PrismaService) {}

  async createTitle(
    data: CreateLibraryTitleDto & { organization_id: string },
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    assertLibraryBookOrganization(scope, data.organization_id);
    // intent_id is the idempotency key, not a column: it never reaches the row.
    const { intent_id, ...fields } = data;
    return this.prisma.$transaction((tx) =>
      runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId: data.organization_id,
          operation: 'title.create',
          intentId: intent_id,
        },
        libraryIntentDigest('title.create', fields),
        async () => {
          const created = await tx.library_titles.create({
            data: {
              ...fields,
              tenant_id: tenantId,
              language: fields.language ?? 'en',
            },
          });
          await auditLibraryMutation(tx, {
            tenantId,
            actorUserId,
            schoolId: data.organization_id,
            action: 'CREATE',
            resourceType: 'LibraryTitle',
            resourceId: created.id,
            changes: { operation: 'title.create' },
          });
          return created;
        },
        (resourceId) =>
          tx.library_titles.findFirst({
            where: { id: resourceId, tenant_id: tenantId },
          }),
      ),
    );
  }

  async listTitles(
    tenantId: string,
    actorUserId: string,
    query: LibraryCursorListQueryDto,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return listLibraryTitlesPage(this.prisma, tenantId, scope, query);
  }

  async getTitle(id: string, tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    const title = await this.prisma.library_titles.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    if (!title) throw new NotFoundException('Title not found');
    const [withAvailability] = await withDerivedAvailability(
      this.prisma,
      tenantId,
      [title],
    );
    return withAvailability;
  }

  async updateTitle(
    id: string,
    tenantId: string,
    actorUserId: string,
    data: UpdateLibraryTitleDto,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    const { intent_id, ...fields } = data;
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.library_titles.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          ...requiredOrganizationRecordScopeWhere(scope),
        },
      });
      if (!existing) throw new NotFoundException('Title not found');
      assertLibraryBookOrganization(scope, existing.organization_id);
      return runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId: existing.organization_id,
          operation: 'title.update',
          intentId: intent_id,
        },
        libraryIntentDigest('title.update', { id, ...fields }),
        async () => {
          const patch: Prisma.library_titlesUncheckedUpdateInput = {
            ...fields,
            updated_at: new Date(),
          };
          const result = await tx.library_titles.updateMany({
            where: {
              id,
              tenant_id: tenantId,
              organization_id: existing.organization_id,
            },
            data: patch,
          });
          if (result.count !== 1)
            throw new NotFoundException('Title not found');
          await auditLibraryMutation(tx, {
            tenantId,
            actorUserId,
            schoolId: existing.organization_id,
            action: 'UPDATE',
            resourceType: 'LibraryTitle',
            resourceId: id,
            changes: { operation: 'title.update' },
          });
          const updated = await tx.library_titles.findFirst({
            where: { id, tenant_id: tenantId },
          });
          if (!updated) throw new NotFoundException('Title not found');
          return updated;
        },
        (resourceId) =>
          tx.library_titles.findFirst({
            where: { id: resourceId, tenant_id: tenantId },
          }),
      );
    });
  }
}
