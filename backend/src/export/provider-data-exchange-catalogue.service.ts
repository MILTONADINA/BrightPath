/** feature 74 FR-011..FR-014: the callers of the governed publication service
 * for the three exchange catalogues. */
import { Injectable } from '@nestjs/common';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import type { CatalogueSourceDraft } from '../platform/catalogue-publication-source.helper';
import type { CatalogueProjection } from '../platform/catalogue-publication.types';
import { catalogueIdentity } from '../platform/catalogue-publication-validation.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ExchangeSourceDecisionDto,
  ExchangeSourceDraftDto,
} from './dto/provider-data-exchange-catalogue.dto';
import {
  activateSchemaVersion,
  endPublished,
  readSource,
  type SourceKey,
  type SourceScope,
} from './provider-data-exchange-catalogue-lifecycle.helper';

@Injectable()
export class ProviderDataExchangeCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publications: CataloguePublicationService,
  ) {}

  async stage(
    actorId: string,
    dto: ExchangeSourceDraftDto,
    projection: CatalogueProjection,
  ) {
    const draft: CatalogueSourceDraft = {
      sourceRef: dto.source_ref,
      sourceVersion: dto.source_version,
      publicationVersion: dto.publication_version,
      supersedesId: dto.supersedes_id ?? null,
      effectiveFrom: new Date(dto.effective_from),
      effectiveTo: new Date(dto.effective_to),
      provenanceRef: dto.provenance_ref,
      reason: dto.reason,
      authorId: actorId,
      catalogueKey: catalogueIdentity(projection),
      projection,
    };
    const staged = await this.publications.stageSource(actorId, draft);
    return {
      state: staged.state,
      source_ref: staged.sourceRef,
      source_version: staged.sourceVersion,
    };
  }

  async decide(
    actorId: string,
    key: SourceKey,
    scope: SourceScope,
    dto: ExchangeSourceDecisionDto,
    lastDay?: string,
  ) {
    if (scope) await this.read(key, scope);
    const recorded = await this.publications.decideSource(
      {
        ...key,
        actorId,
        organizationId: scope?.organizationId,
        decision: dto.decision,
        reviewRef: dto.review_ref,
        reason: dto.reason,
      },
      dto.decision === 'revoked'
        ? (tx) => endPublished(tx, key, scope, lastDay)
        : undefined,
    );
    return {
      decision: recorded.decision,
      decision_version: recorded.decision_version,
    };
  }

  async publish(actorId: string, key: SourceKey, scope: SourceScope) {
    if (scope) await this.read(key, scope);
    return this.publications.publish({
      ...key,
      actorId,
      organizationId: scope?.organizationId,
    });
  }

  read(key: SourceKey, scope: SourceScope) {
    return this.prisma.$transaction((tx) => readSource(tx, key, scope));
  }

  activate(actorId: string, key: SourceKey) {
    return this.prisma.$transaction((tx) =>
      activateSchemaVersion(tx, key, actorId),
    );
  }
}
