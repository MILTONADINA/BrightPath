import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';
import { PrismaService } from '../prisma/prisma.service';
import { UserConsentHistoryController } from './user-consent-history.controller';
import { UserConsentHistoryService } from './user-consent-history.service';

@Module({
  controllers: [ConsentsController, UserConsentHistoryController],
  providers: [ConsentsService, UserConsentHistoryService, PrismaService],
})
export class ConsentsModule {}
