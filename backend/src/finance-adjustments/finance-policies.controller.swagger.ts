import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  FinanceAdjustmentsApprovalPolicyResponseDto,
  FinanceAdjustmentsCollectionPolicyResponseDto,
} from './dto/finance-adjustments-policy.dto';
import { FinanceAdjustmentsPlanResponseDto } from './dto/finance-adjustments-plan.dto';

/**
 * Per-route operation summary and success response of FinancePoliciesController.
 * The Api*Ok / Api*Created names are what the controller route scanner reads
 * as a declared success schema (common/testing/controller-route-scan.ts).
 */
export const ApiPrepareApprovalCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Prepare a versioned, currency-specific approval threshold policy',
    }),
    ApiCreatedResponse({ type: FinanceAdjustmentsApprovalPolicyResponseDto }),
  );
export const ApiApproveApprovalOk = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Approve a threshold policy (approver differs from preparer)',
    }),
    ApiOkResponse({ type: FinanceAdjustmentsApprovalPolicyResponseDto }),
  );
export const ApiPrepareCollectionCreated = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Draft a reminder/penalty/collection policy (drafts never act)',
    }),
    ApiCreatedResponse({ type: FinanceAdjustmentsCollectionPolicyResponseDto }),
  );
export const ApiProposePlanCreated = () =>
  applyDecorators(
    ApiOperation({ summary: 'Propose a payment plan (silence never accepts)' }),
    ApiCreatedResponse({ type: FinanceAdjustmentsPlanResponseDto }),
  );
export const ApiAcceptPlanOk = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Payer accepts a proposed plan as an explicit act',
    }),
    ApiOkResponse({ type: FinanceAdjustmentsPlanResponseDto }),
  );
export const ApiMissedInstallmentOk = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Record a missed installment; opens review, never restricts access',
    }),
    ApiOkResponse({ type: FinanceAdjustmentsPlanResponseDto }),
  );
export const ApiRenegotiatePlanOk = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Supersede a plan with new proposed terms; prior terms preserved',
    }),
    ApiOkResponse({ type: FinanceAdjustmentsPlanResponseDto }),
  );
