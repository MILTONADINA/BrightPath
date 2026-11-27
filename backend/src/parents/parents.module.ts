import { Module } from '@nestjs/common';
import { ParentsController } from './parents.controller';
import { ParentsConsentsController } from './parents-consents.controller';
import { ParentsProfileController } from './parents-profile.controller';
import { ParentsService } from './parents.service';
import { ParentsChildrenService } from './parents-children.service';
import { ParentsConsentsService } from './parents-consents.service';
import { ParentsProfileService } from './parents-profile.service';
import { PrismaService } from '../prisma/prisma.service';
import { ParentsConsentBatchController } from './parents-consent-batch.controller';

@Module({
  controllers: [
    ParentsController,
    ParentsConsentsController,
    ParentsConsentBatchController,
    ParentsProfileController,
  ],
  providers: [
    ParentsService,
    ParentsChildrenService,
    ParentsConsentsService,
    ParentsProfileService,
    PrismaService,
  ],
  exports: [ParentsService],
})
export class ParentsModule {}
