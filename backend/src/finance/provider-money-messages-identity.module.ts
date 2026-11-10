import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  DEFAULT_PROVIDER_OPERATION_GRANTS,
  PROVIDER_OPERATION_GRANTS,
} from '../common/capabilities/provider-money-messages-identity.capabilities';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import { ProviderOperationsReadController } from './provider-operations-read.controller';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import {
  NoLiveProviderAdapter,
  PROVIDER_OPERATION_ADAPTER,
} from './provider-operation-adapter';

/**
 * Feature 75 provider-operation separation. Binds NO live provider (FR-010,
 * O-19-3) and an empty capability grant table (OWNER-GRANT-001).
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ProviderMoneyMessagesIdentityController,
    ProviderOperationsReadController,
  ],
  providers: [
    ProviderMoneyMessagesIdentityService,
    ProviderOperationsReadService,
    { provide: PROVIDER_OPERATION_ADAPTER, useClass: NoLiveProviderAdapter },
    { provide: PROVIDER_OPERATION_GRANTS, useValue: DEFAULT_PROVIDER_OPERATION_GRANTS },
  ],
})
export class ProviderMoneyMessagesIdentityModule {}
