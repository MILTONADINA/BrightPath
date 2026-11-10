import { Module } from '@nestjs/common';
import {
  NoProductAnalyticsApproval,
  NoProductAnalyticsSink,
  PRODUCT_ANALYTICS_APPROVAL,
  PRODUCT_ANALYTICS_SINK,
  ProductAnalyticsGate,
} from './product-analytics-gate';

/**
 * Binds the analytics gate to the deny-all approval source and the discarding
 * sink. A reviewed approval record and a provider adapter replace these providers
 * only after the BP-PRODUCT-ANALYTICS-001 approvals exist; no live key is bound.
 */
@Module({
  providers: [
    ProductAnalyticsGate,
    {
      provide: PRODUCT_ANALYTICS_APPROVAL,
      useClass: NoProductAnalyticsApproval,
    },
    { provide: PRODUCT_ANALYTICS_SINK, useClass: NoProductAnalyticsSink },
  ],
  exports: [ProductAnalyticsGate],
})
export class ProductAnalyticsGateModule {}
