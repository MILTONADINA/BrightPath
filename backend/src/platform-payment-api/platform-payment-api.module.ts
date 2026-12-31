import { Module } from '@nestjs/common';
import { PlatformPaymentSettlementBinding } from '../platform-payment-settlement/platform-payment-settlement.binding';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import {
  PLATFORM_PAYMENT_BINDING,
  PLATFORM_PAYMENT_STORES,
  UNBOUND_PLATFORM_PAYMENT_PROVIDERS,
} from './platform-payment-api.ports';
import { PlatformPaymentCallbackController } from './platform-payment-callback.controller';
import { PlatformPaymentCallbackService } from './platform-payment-callback.service';
import { PlatformPaymentComposition } from './platform-payment-composition';
import { PlatformPaymentEvidence } from './platform-payment-evidence';
import { PlatformPaymentReviewController } from './platform-payment-review.controller';
import { PlatformPaymentReviewService } from './platform-payment-review.service';
import { PlatformPaymentSchoolService } from './platform-payment-school.service';
import {
  PlatformPaymentDatabase,
  postgresPlatformPaymentStores,
} from './platform-payment-stores';
import { PlatformPaymentController } from './platform-payment.controller';

/**
 * Platform payment routes. No provider is bound and every route is catalogued
 * DISABLED, so registering this enables nothing.
 */
@Module({
  controllers: [
    PlatformPaymentCallbackController,
    PlatformPaymentController,
    PlatformPaymentReviewController,
  ],
  providers: [
    PlatformPaymentDatabase,
    {
      provide: PLATFORM_PAYMENT_STORES,
      inject: [PlatformPaymentDatabase],
      useFactory: postgresPlatformPaymentStores,
    },
    {
      provide: PLATFORM_PAYMENT_BINDING,
      useValue: UNBOUND_PLATFORM_PAYMENT_PROVIDERS,
    },
    PlatformOperatorGrantGuard,
    SubscriptionCacheService,
    PlatformPaymentSettlementBinding,
    PlatformPaymentComposition,
    PlatformPaymentSchoolService,
    PlatformPaymentCallbackService,
    PlatformPaymentReviewService,
    PlatformPaymentEvidence,
  ],
  exports: [PlatformPaymentEvidence, PLATFORM_PAYMENT_STORES],
})
export class PlatformPaymentApiModule {}
