import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FinanceAdjustmentsOperation, type FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import { FinanceAdjustmentsControllerDocs, FinanceAdjustmentsMutationDocs } from './finance-adjustments-swagger.helper';
import { FinancePoliciesService } from './finance-policies.service';
import { FinancePlanAgreementsService } from './finance-plan-agreements.service';
import {
  FinanceAdjustmentsApprovalPolicyResponseDto,
  FinanceAdjustmentsCollectionPolicyResponseDto,
  FinanceAdjustmentsIntentOnlyDto,
  FinanceAdjustmentsPrepareApprovalPolicyDto,
  FinanceAdjustmentsPrepareCollectionPolicyDto,
} from './dto/finance-adjustments-policy.dto';
import {
  FinanceAdjustmentsMissedInstallmentDto,
  FinanceAdjustmentsPlanResponseDto,
  FinanceAdjustmentsProposePlanDto,
  FinanceAdjustmentsRenegotiatePlanDto,
} from './dto/finance-adjustments-plan.dto';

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
  @ApiOperation({ summary: 'Prepare a versioned, currency-specific approval threshold policy' })
  @ApiCreatedResponse({ type: FinanceAdjustmentsApprovalPolicyResponseDto })
  prepareApproval(@FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal, @Body() dto: FinanceAdjustmentsPrepareApprovalPolicyDto) {
    return this.policies.prepareApproval(p, dto);
  }

  @Post('approval-policies/:id/approve')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.approval_policy.approve')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Approve a threshold policy (approver differs from preparer)' })
  @ApiOkResponse({ type: FinanceAdjustmentsApprovalPolicyResponseDto })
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
  @ApiOperation({ summary: 'Draft a reminder/penalty/collection policy (drafts never act)' })
  @ApiCreatedResponse({ type: FinanceAdjustmentsCollectionPolicyResponseDto })
  prepareCollection(@FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal, @Body() dto: FinanceAdjustmentsPrepareCollectionPolicyDto) {
    return this.policies.prepareCollection(p, dto);
  }

  @Post('plan-agreements')
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.propose')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Propose a payment plan (silence never accepts)' })
  @ApiCreatedResponse({ type: FinanceAdjustmentsPlanResponseDto })
  propose(@FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal, @Body() dto: FinanceAdjustmentsProposePlanDto) {
    return this.plans.propose(p, dto);
  }

  @Post('plan-agreements/:id/accept')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.accept')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Payer accepts a proposed plan as an explicit act' })
  @ApiOkResponse({ type: FinanceAdjustmentsPlanResponseDto })
  accept(@FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal, @Param('id', Uuid()) id: string, @Body() dto: FinanceAdjustmentsIntentOnlyDto) {
    return this.plans.accept(p, id, dto);
  }

  @Post('plan-agreements/:id/missed-installment')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_agreement.missed')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Record a missed installment; opens review, never restricts access' })
  @ApiOkResponse({ type: FinanceAdjustmentsPlanResponseDto })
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
  @ApiOperation({ summary: 'Supersede a plan with new proposed terms; prior terms preserved' })
  @ApiOkResponse({ type: FinanceAdjustmentsPlanResponseDto })
  renegotiate(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsRenegotiatePlanDto,
  ) {
    return this.plans.renegotiate(p, id, dto);
  }
}
