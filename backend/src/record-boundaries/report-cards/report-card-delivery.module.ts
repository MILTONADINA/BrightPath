import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { schoolAdapterPort } from '../../security-ops/security-approver-bindings.helper';
import { REPORT_CARD_DELIVERY_APPROVERS } from './report-card-delivery-governance.helper';
import { ReportCardDeliveryDraftController } from './report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from './report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from './report-card-delivery-policy.controller';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { ReportCardDeliveryReadService } from './report-card-delivery-read.service';

/**
 * FR-045 / FR-046. The approver is the person the school named for the
 * `report_card_delivery` family (feature 30 FR-025..FR-028).
 */
@Module({
  imports: [ApproverGrantsModule],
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
      useFactory: schoolAdapterPort,
      inject: [NamedApproverService],
    },
  ],
})
export class ReportCardDeliveryModule {}
