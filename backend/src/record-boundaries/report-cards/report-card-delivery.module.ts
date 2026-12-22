import { Module } from '@nestjs/common';
import {
  REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
  REPORT_CARD_DELIVERY_APPROVERS,
} from './report-card-delivery-governance.helper';
import { ReportCardDeliveryDraftController } from './report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from './report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from './report-card-delivery-policy.controller';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { ReportCardDeliveryReadService } from './report-card-delivery-read.service';

/**
 * FR-045 / FR-046. The approver port is bound to refuse until the shared
 * approver-grant owner supplies the real binding here.
 */
@Module({
  controllers: [
    ReportCardDeliveryDraftController,
    ReportCardDeliveryPolicyController,
    ReportCardDeliveryObservationController,
  ],
  providers: [
    ReportCardDeliveryLifecycleService,
    ReportCardDeliveryReadService,
    {
      provide: REPORT_CARD_DELIVERY_APPROVERS,
      useValue: REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
    },
  ],
})
export class ReportCardDeliveryModule {}
