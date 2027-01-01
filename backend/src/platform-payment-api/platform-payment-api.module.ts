import { Global, Module } from '@nestjs/common';
import { PlatformPaymentSettlementBinding } from '../platform-payment-settlement/platform-payment-settlement.binding';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import {
  PLATFORM_PAYMENT_BINDING,
  PLATFORM_PAYMENT_STORES,
} from './platform-payment-api.ports';
import { PlatformPaymentBillController } from './platform-payment-bill.controller';
import { PlatformPaymentCallbackController } from './platform-payment-callback.controller';
import { PlatformPaymentCallbackService } from './platform-payment-callback.service';
import { PlatformPaymentComposition } from './platform-payment-composition';
import { PlatformPaymentExitController } from './platform-payment-exit.controller';
import { PlatformPaymentExitService } from './platform-payment-exit.service';
import { PlatformPaymentOperatorGuard } from './platform-payment-operator.guard';
import { PlatformPaymentEvidence } from './platform-payment-evidence';
import { PlatformPaymentRedrive } from './platform-payment-redrive';
import { PlatformPaymentReviewController } from './platform-payment-review.controller';
import { PlatformPaymentReviewService } from './platform-payment-review.service';
import { platformPaymentSandboxBinding } from './platform-payment-sandbox.binding';
import { PlatformPaymentSchoolService } from './platform-payment-school.service';
import {
  PlatformPaymentDatabase,
  postgresPlatformPaymentStores,
} from './platform-payment-stores';
import { PlatformPaymentController } from './platform-payment.controller';

/**
 * Platform payment routes, all catalogued DISABLED. A provider is bound only in
 * a practice runtime that asks for the sandbox (R-10).
 *
 * Global so the payment-cleanup cron can re-drive unsettled rows (R-12)
 * without school-fee modules importing the platform path.
 */
@Global()
@Module({
  imports: [RoleGrantsModule],
  controllers: [
    PlatformPaymentBillController,
    PlatformPaymentCallbackController,
    PlatformPaymentController,
    PlatformPaymentExitController,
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
      useFactory: () => platformPaymentSandboxBinding(process.env),
    },
    PlatformPaymentOperatorGuard,
    SubscriptionCacheService,
    PlatformPaymentSettlementBinding,
    PlatformPaymentComposition,
    PlatformPaymentSchoolService,
    PlatformPaymentCallbackService,
    PlatformPaymentReviewService,
    PlatformPaymentExitService,
    PlatformPaymentRedrive,
    PlatformPaymentEvidence,
  ],
  exports: [
    PlatformPaymentEvidence,
    PlatformPaymentRedrive,
    PLATFORM_PAYMENT_STORES,
  ],
})
export class PlatformPaymentApiModule {}
