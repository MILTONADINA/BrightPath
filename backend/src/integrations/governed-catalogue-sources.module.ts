import { Module } from '@nestjs/common';
import { CataloguePublicationModule } from '../platform/catalogue-publication.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProviderContractSourcesController } from './provider-contract-sources.controller';
import { VideoEvidenceSourcesController } from './video-evidence-sources.controller';

/** J138 and J192: the HTTP surface of the reviewed catalogue sources. */
@Module({
  imports: [PrismaModule, CataloguePublicationModule],
  controllers: [
    ProviderContractSourcesController,
    VideoEvidenceSourcesController,
  ],
})
export class GovernedCatalogueSourcesModule {}
