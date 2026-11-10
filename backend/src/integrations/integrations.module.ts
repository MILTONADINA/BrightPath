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
import { IntegrationsWebhooksController } from './integrations-webhooks.controller';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import { IntegrationsWebhooksKeysService } from './integrations-webhooks-keys.service';
import { WebhookAdmissionGuard } from './webhook-admission.guard';
import { WebhookCapabilityGuard } from './webhook-capability.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, HttpModule, ConfigModule],
  controllers: [
    IntegrationsController,
    IntegrationsManagementController,
    IntegrationsCountryConfigController,
    IntegrationsWebhooksController,
  ],
  providers: [
    IntegrationsService,
    IntegrationsCredentialsService,
    IntegrationsTestService,
    IntegrationsMessagingTestService,
    IntegrationsManagementService,
    IntegrationsCountryConfigService,
    IntegrationsWebhooksService,
    IntegrationsWebhooksKeysService,
    WebhookAdmissionGuard,
    WebhookCapabilityGuard,
  ],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
