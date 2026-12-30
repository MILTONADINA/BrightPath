import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import {
  FinanceAdjustmentsControllerDocs,
  FinanceAdjustmentsMutationDocs,
} from './finance-adjustments-swagger.helper';
import { FinancePoliciesService } from './finance-policies.service';
import { FinancePlanAgreementsService } from './finance-plan-agreements.service';
import {
  FinanceAdjustmentsIntentOnlyDto,
  FinanceAdjustmentsPrepareApprovalPolicyDto,
  FinanceAdjustmentsPrepareCollectionPolicyDto,
} from './dto/finance-adjustments-policy.dto';
import {
  FinanceAdjustmentsMissedInstallmentDto,
  FinanceAdjustmentsProposePlanDto,
  FinanceAdjustmentsRenegotiatePlanDto,
} from './dto/finance-adjustments-plan.dto';
import * as doc from './finance-policies.controller.swagger';

const Mutation = () => Throttle({ long: { limit: 20, ttl: 60_000 } });
const Uuid = () => new ParseUUIDPipe({ version: '4' });

/** Threshold and collection policies, and payment-plan agreements (dark). */
@ApiTags('Finance Adjustments')
@FinanceAdjustmentsControllerDocs()
@Controller('finance')
export class FinancePoliciesController {
  constructor(
    private readonly policies: FinancePoliciesService,
    private readonly plans: FinancePlanAgreementsService,
  ) {}

  @Post('approval-policies')
  @Mutation()
  @FinanceAdjustmentsOperation('finance.approval_policy.prepare')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiPrepareApprovalCreated()
  prepareApproval(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsPrepareApprovalPolicyDto,
  ) {
    return this.policies.prepareApproval(p, dto);
  }

  @Post('approval-policies/:id/approve')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.approval_policy.approve')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiApproveApprovalOk()
  approveApproval(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsIntentOnlyDto,
  ) {
    return this.policies.approveApproval(p, id, dto);
  }

  @Post('collection-policies')
  @Mutation()
  @FinanceAdjustmentsOperation('finance.collection_policy.prepare')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiPrepareCollectionCreated()
  prepareCollection(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsPrepareCollectionPolicyDto,
  ) {
    return this.policies.prepareCollection(p, dto);
  }

  @Post('plan-agreements')
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.propose')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiProposePlanCreated()
  propose(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsProposePlanDto,
  ) {
    return this.plans.propose(p, dto);
  }

  @Post('plan-agreements/:id/accept')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.accept')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiAcceptPlanOk()
  accept(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsIntentOnlyDto,
  ) {
    return this.plans.accept(p, id, dto);
  }

  @Post('plan-agreements/:id/missed-installment')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.missed')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiMissedInstallmentOk()
  missed(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsMissedInstallmentDto,
  ) {
    return this.plans.missed(p, id, dto);
  }

  @Post('plan-agreements/:id/renegotiate')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.renegotiate')
  @FinanceAdjustmentsMutationDocs()
  @doc.ApiRenegotiatePlanOk()
  renegotiate(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsRenegotiatePlanDto,
  ) {
    return this.plans.renegotiate(p, id, dto);
  }
}
