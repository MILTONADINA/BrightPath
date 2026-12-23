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
import { ProviderCustodyController } from './provider-custody.controller';
import { ProviderDecisionsController } from './provider-decisions.controller';
import { ProviderCustodyOAuthService } from './provider-custody-oauth.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import { ProviderCustodyAdmissionGuard } from './provider-custody-admission.guard';
import {
  EMPTY_PROVIDER_OAUTH_ADAPTERS,
  PROVIDER_OAUTH_ADAPTERS,
} from './provider-custody.helper';
import { IntegrationsWebhooksController } from './integrations-webhooks.controller';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import { IntegrationsWebhooksKeysService } from './integrations-webhooks-keys.service';
import { WebhookAdmissionGuard } from './webhook-admission.guard';
import { WebhookCapabilityGuard } from './webhook-capability.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  GOVERNED_CALLBACK_ROUTES,
  governedCallbackRoutes,
} from './governed-callback-routes.helper';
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
    ProviderCustodyController,
    ProviderDecisionsController,
    IntegrationsWebhooksController,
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
    ProviderDecisionsService,
    ProviderCustodyOAuthService,
    ProviderCustodyAdmissionGuard,
    // Feature 73: no provider adapter ships (no live keys, no SDK calls).
    {
      provide: PROVIDER_OAUTH_ADAPTERS,
      useValue: EMPTY_PROVIDER_OAUTH_ADAPTERS,
    },
    IntegrationsWebhooksService,
    IntegrationsWebhooksKeysService,
    WebhookAdmissionGuard,
    WebhookCapabilityGuard,
    // Feature 55 GR-05: published callback account routes, never drafts.
    {
      provide: GOVERNED_CALLBACK_ROUTES,
      useFactory: governedCallbackRoutes,
      inject: [PrismaService],
    },
  ],
  exports: [IntegrationsService, ProviderDecisionsService],
})
export class IntegrationsModule {}
