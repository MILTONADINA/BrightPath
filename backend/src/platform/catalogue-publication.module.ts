import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { NamedPublicationReview } from './catalogue-named-review.helper';
import { DatabasePublicationSource } from './catalogue-publication-source.helper';
import { CataloguePublicationService } from './catalogue-publication.service';
import {
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
} from './catalogue-publication.types';

/** Reviewed catalogue publications and their bindings, with no route. The
 * persisted source serves the noncommercial families; the commercial price
 * list stays unbound. */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  providers: [
    CataloguePublicationService,
    NamedPublicationReview,
    { provide: PUBLICATION_REVIEW_PORT, useExisting: NamedPublicationReview },
    { provide: PUBLICATION_SOURCE_PORT, useClass: DatabasePublicationSource },
  ],
  exports: [CataloguePublicationService],
})
export class CataloguePublicationModule {}
