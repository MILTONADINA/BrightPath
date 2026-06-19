import { Module } from '@nestjs/common';
import { IntegrationsService } from './integrations.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { IntegrationsManagementService } from './integrations-management.service';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsManagementController } from './integrations-management.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, HttpModule, ConfigModule],
  controllers: [IntegrationsController, IntegrationsManagementController],
  providers: [
    IntegrationsService,
    IntegrationsCredentialsService,
    IntegrationsTestService,
    IntegrationsMessagingTestService,
    IntegrationsManagementService,
  ],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
