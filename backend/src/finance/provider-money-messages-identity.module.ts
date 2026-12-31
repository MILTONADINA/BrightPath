import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PROVIDER_OPERATION_GRANTS } from '../common/capabilities/provider-money-messages-identity.capabilities';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import { ProviderOperationsReadController } from './provider-operations-read.controller';
import { ProviderMandateRevokeController } from './provider-mandate-revoke.controller';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import { ProviderMandateRevoker } from './provider-mandate-revoke.helper';
import { PROVIDER_OPERATION_ADAPTER } from './provider-operation-adapter';
import { providerOperationAdapterFor } from './provider-operation-simulated.adapter';
import { StoredProviderOperationGrants } from './provider-operation-stored-grants';
import {
  MANDATE_ENTITLEMENT_CHECKER,
  type MandateEntitlementChecker,
  PAYOUT_ENTITLEMENT_RESERVER,
  type PayoutEntitlementReserver,
  UnresolvedMandateEntitlementChecker,
  UnresolvedPayoutEntitlementReserver,
} from './provider-operation-reservation.helper';
import {
  PROVIDER_ENTITLEMENT_PORTS,
  type ProviderEntitlementPorts,
} from './provider-operation-dispatch.helper';
import { ProviderMandateLapseGuard } from './provider-mandate-lapse.helper';

/**
 * Feature 75 provider-operation separation. Binds NO live provider (FR-010,
 * O-19-3): the no-live adapter, or the socket-free practice adapter in a
 * practice runtime with the setting on. Callers are admitted by stored school
 * grants only.
 *
 * FR-014 entitlement ports bind fail-closed defaults: no payout entitlement
 * source and no school mandate-entitlement source is approved, so every
 * payout and mandate dispatch denies before effect until one is bound.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ProviderMoneyMessagesIdentityController,
    ProviderOperationsReadController,
    ProviderMandateRevokeController,
  ],
  providers: [
    ProviderMoneyMessagesIdentityService,
    ProviderOperationsReadService,
    ProviderMandateRevoker,
    ProviderMandateLapseGuard,
    {
      provide: PROVIDER_OPERATION_ADAPTER,
      useFactory: () => providerOperationAdapterFor(process.env),
    },
    {
      provide: PAYOUT_ENTITLEMENT_RESERVER,
      useClass: UnresolvedPayoutEntitlementReserver,
    },
    {
      provide: MANDATE_ENTITLEMENT_CHECKER,
      useClass: UnresolvedMandateEntitlementChecker,
    },
    {
      provide: PROVIDER_ENTITLEMENT_PORTS,
      useFactory: (
        payout: PayoutEntitlementReserver,
        mandate: MandateEntitlementChecker,
      ): ProviderEntitlementPorts => ({ payout, mandate }),
      inject: [PAYOUT_ENTITLEMENT_RESERVER, MANDATE_ENTITLEMENT_CHECKER],
    },
    {
      provide: PROVIDER_OPERATION_GRANTS,
      useClass: StoredProviderOperationGrants,
    },
  ],
})
export class ProviderMoneyMessagesIdentityModule {}
