import { Module } from '@nestjs/common';
import { PlatformModule } from '../../platform/platform.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { WebhookEventTypeCatalogueController } from './webhook-event-type-catalogue.controller';
import { WebhookEventTypeCatalogueService } from './webhook-event-type-catalogue.service';

/** feature 76 FR-014. PlatformModule exports the publication service. */
@Module({
  imports: [PrismaModule, PlatformModule],
  controllers: [WebhookEventTypeCatalogueController],
  providers: [WebhookEventTypeCatalogueService],
})
export class WebhookEventTypeCatalogueModule {}
