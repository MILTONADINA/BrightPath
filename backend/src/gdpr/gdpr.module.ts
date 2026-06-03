import { Module } from '@nestjs/common';
import { GdprController } from './gdpr.controller';
import { GdprService } from './gdpr.service';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [GdprController],
  providers: [
    GdprService,
    GdprConsentsService,
    GdprDataService,
    GdprErasureService,
    PrismaService,
  ],
  exports: [GdprService],
})
export class GdprModule {}
