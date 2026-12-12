import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { publishCatalogueClosure } from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { PublishCatalogueClosureDto } from './dto/tertiary-catalogue-publication.dto';
import {
  CATALOGUE_PUBLISHER_ROLES,
  CATALOGUE_PUBLICATION_REFUSALS,
  loadManifestDrafts,
} from './university-catalogue-publication.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export interface CataloguePublicationResult {
  status: 'published' | 'replayed';
  organization_id: string;
  publication_version: number;
  item_count: number;
}

/**
 * UniversityCataloguePublicationService — FR-021 / BP-TERTIARY-CATALOGUE-PUBLICATION-001.
 * One Serializable transaction: replay by intent, school scope, draft existence,
 * the pure closure validation (publisher authority, drafter separation, review,
 * leaf, dependencies), then the row and its audit row. Refusals write nothing.
 */
@Injectable()
export class UniversityCataloguePublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    context: UniversityAuthorizationContext,
    dto: PublishCatalogueClosureDto,
  ): Promise<CataloguePublicationResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.publishInTransaction(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'CATALOGUE_PUBLICATION_CHANGED_CONCURRENTLY',
          message: 'The catalogue changed concurrently; re-read and retry',
        });
      }
      throw error;
    }
  }

  private async publishInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: PublishCatalogueClosureDto,
  ): Promise<CataloguePublicationResult> {
    const tenantId = context.tenantId;
    const manifest = dto.items.map((i) => ({
      kind: i.kind,
      id: i.id,
      reviewed: i.reviewed,
      depends_on: i.depends_on,
    }));
    const prior = await tx.tertiary_catalogue_publications.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.organization_id !== dto.organization_id ||
        JSON.stringify(prior.manifest) !== JSON.stringify(manifest)
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different publication',
        });
      }
      return this.resultOf(prior, 'replayed');
    }
    if (
      !scopeCoversOrganization(context.organizationScope, dto.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'CATALOGUE_PUBLICATION_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    const school = await tx.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) {
      throw new UnprocessableEntityException({
        code: 'CATALOGUE_PUBLICATION_SCHOOL_NOT_FOUND',
        message: 'The school is not defined for this tenant',
      });
    }

    const keys = [...new Set(dto.items.map((i) => i.id))];
    if (keys.length !== dto.items.length) {
      throw new UnprocessableEntityException({
        code: 'CATALOGUE_ITEM_DUPLICATE',
        message: 'Each manifest item key must appear once',
      });
    }
    const leaf = { tenant_id: tenantId, organization_id: dto.organization_id };
    const { found, authoredByPublisher } = await loadManifestDrafts(
      tx,
      leaf,
      dto.items,
      context.userId,
    );
    if (keys.some((k) => !found.has(k))) {
      throw new UnprocessableEntityException({
        code: 'CATALOGUE_ITEM_UNKNOWN',
        message: 'A manifest item has no draft version in this school',
      });
    }

    const verdict = publishCatalogueClosure({
      leafId: dto.organization_id,
      items: dto.items.map((i) => ({
        kind: i.kind,
        id: i.id,
        leafId: dto.organization_id,
        reviewed: i.reviewed,
        dependsOn: i.depends_on,
      })),
      publisherAuthorised: context.roleRows.some((r) =>
        CATALOGUE_PUBLISHER_ROLES.has(r.role),
      ),
      publisherIsDraftEditor: authoredByPublisher,
      // Authority is read from this request's role rows, so it cannot be stale here.
      stalePublisherAuthority: false,
    });
    if (verdict.status === 'refused') {
      const refuse = CATALOGUE_PUBLICATION_REFUSALS[verdict.reason];
      throw refuse
        ? refuse()
        : new UnprocessableEntityException(verdict.reason);
    }

    const latest = await tx.tertiary_catalogue_publications.findFirst({
      where: leaf,
      orderBy: { publication_version: 'desc' },
      select: { publication_version: true },
    });
    const version = (latest?.publication_version ?? 0) + 1;
    const row = await tx.tertiary_catalogue_publications.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        publication_version: version,
        item_count: verdict.itemCount,
        manifest,
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: context.userId,
        action: 'tertiary.catalogue.publication_created',
        resource_type: 'tertiary_catalogue_publication',
        resource_id: row.id,
        school_id: dto.organization_id,
        changes: {
          publication_version: version,
          item_count: verdict.itemCount,
        },
        status: 'success',
      },
    });
    return this.resultOf(row, 'published');
  }

  private resultOf(
    row: {
      organization_id: string;
      publication_version: number;
      item_count: number;
    },
    status: 'published' | 'replayed',
  ): CataloguePublicationResult {
    return {
      status,
      organization_id: row.organization_id,
      publication_version: row.publication_version,
      item_count: row.item_count,
    };
  }
}
