import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { publishCatalogueVersion } from './catalogue-publication.helper';
import {
  DatabasePublicationSource,
  stageCatalogueSource,
  decideCatalogueSource,
  type CatalogueSourceDraft,
  type SourceDecision,
} from './catalogue-publication-source.helper';
import {
  NoPublicationReview,
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
  type PublicationRequest,
  type PublicationReviewPort,
  type PublicationSourcePort,
} from './catalogue-publication.types';

/** Internal publication mechanism, not an HTTP route or release authority.
 * The default commercial-source and reviewer bindings refuse. Other source
 * families resolve persisted reviewed imports. No role label
 * grants approval; tenant families require the institution's named approver.
 * Where the review binding is request-scoped, so is this service. The caller
 * derives `actorId` from the authenticated principal, never from a body.
 */
@Injectable()
export class CataloguePublicationService {
  private readonly source: PublicationSourcePort;
  private readonly review: PublicationReviewPort<Prisma.TransactionClient>;
  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(PUBLICATION_SOURCE_PORT) source?: PublicationSourcePort,
    @Optional()
    @Inject(PUBLICATION_REVIEW_PORT)
    review?: PublicationReviewPort<Prisma.TransactionClient>,
  ) {
    this.source = source ?? new DatabasePublicationSource();
    this.review = review ?? new NoPublicationReview();
  }
  publish(request: PublicationRequest) {
    // Failure (including a lost commit response) is not reported as success.
    // Retry the same authoritative source version; the retained fact resolves it.
    return this.prisma.$transaction((tx) =>
      publishCatalogueVersion(
        tx,
        request,
        this.source,
        this.review,
        new Date(),
      ),
    );
  }

  stageSource(actorId: string, draft: CatalogueSourceDraft) {
    return this.prisma.$transaction((tx) =>
      stageCatalogueSource(tx, actorId, draft, this.review),
    );
  }

  decideSource(decision: SourceDecision) {
    return this.prisma.$transaction((tx) =>
      decideCatalogueSource(tx, decision, this.review, new Date()),
    );
  }
}
