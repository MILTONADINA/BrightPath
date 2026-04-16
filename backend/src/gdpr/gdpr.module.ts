import { Module } from '@nestjs/common';
import { GdprController } from './gdpr.controller';
import { GdprService } from './gdpr.service';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [GdprController],
  providers: [GdprService, GdprConsentsService, GdprDataService, PrismaService],
  exports: [GdprService],
})
export class GdprModule {}
