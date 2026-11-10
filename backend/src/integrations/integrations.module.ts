import { Module } from '@nestjs/common';
import { IntegrationsService } from './integrations.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsTestService } from './integrations-test.service';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { IntegrationsManagementService } from './integrations-management.service';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsManagementController } from './integrations-management.controller';
import { IntegrationsCountryConfigController } from './integrations-country-config.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ProviderCallbackService } from './provider-callback.service';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';
import { ProviderCallbackController } from './provider-callback.controller';
import { ProviderCallbackReceiptsController } from './provider-callback-receipts.controller';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, HttpModule, ConfigModule],
  controllers: [
    IntegrationsController,
    IntegrationsManagementController,
    IntegrationsCountryConfigController,
    ProviderCallbackReceiptsController,
    ProviderCallbackController,
  ],
  providers: [
    IntegrationsService,
    IntegrationsCredentialsService,
    IntegrationsTestService,
    IntegrationsMessagingTestService,
    IntegrationsManagementService,
    IntegrationsCountryConfigService,
    ProviderCallbackService,
    ProviderCallbackReconciliationService,
  ],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
