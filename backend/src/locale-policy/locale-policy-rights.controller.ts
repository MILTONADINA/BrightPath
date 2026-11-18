import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { LocalePolicySchoolQueryDto } from './dto/locale-policy-common.dto';
import {
  LocalePolicyErasureActionDto,
  LocalePolicyOpenRightsCaseDto,
  LocalePolicyRightsCaseDto,
  LocalePolicyRightsReceiptDto,
} from './dto/locale-policy-rights.dto';
import {
  LocalePolicyAdmissionGuard,
  LocalePolicyOperation,
} from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyErasureService } from './locale-policy-erasure.service';
import {
  localePolicyActor,
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import { LocalePolicyIntentHeader } from './locale-policy-route.decorators';
import { LocalePolicyRightsIntakeService } from './locale-policy-rights-intake.service';
import { PrivacyRightsGrantGate } from './locale-policy-rights-route-merge.helper';

/**
 * BP-RIGHTS-INTAKE-001 and BP-RIGHTS-ERASE-001 routes (US-24.3, US-24.4),
 * relative to /api/v1. Disabled in V1 (LB-08-RIGHTS-MANUAL): the admission
 * guard answers RELEASE.OPERATION.DISABLED before any guard or domain read.
 */
@ApiTags('Locale Policy')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED, or case not visible (identical body)',
})
@Controller('privacy/rights-cases')
@UseGuards(LocalePolicyAdmissionGuard, SupabaseGuard)
export class LocalePolicyRightsController {
  constructor(
    private readonly intake: LocalePolicyRightsIntakeService,
    private readonly erasure: LocalePolicyErasureService,
  ) {}

  @Post()
  @HttpCode(202)
  @LocalePolicyOperation('PRIVACY_RIGHTS_CASE_OPEN')
  @PrivacyRightsGrantGate('privacy.rights_case.open')
  @Throttle({ long: { limit: 5, ttl: 3_600_000 } })
  @LocalePolicyIntentHeader()
  @ApiOperation({
    summary:
      'Open or reconcile one identity-opaque rights case (neutral receipt)',
  })
  @ApiAcceptedResponse({ type: LocalePolicyRightsReceiptDto })
  open(
    @Request() req: LocalePolicyRequest,
    @Body() dto: LocalePolicyOpenRightsCaseDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyRightsReceiptDto> {
    requireIntentId(key, dto.intent_id);
    const { tenantId, actorId } = localePolicyActor(req);
    return this.intake.open({ tenantId, actorId }, dto);
  }

  @Get(':id')
  @UseGuards(LocalePolicyCapabilityGuard)
  @LocalePolicyOperation('PRIVACY_RIGHTS_CASE_READ')
  @PrivacyRightsGrantGate('privacy.rights_case.read')
  @ApiOperation({
    summary: 'Case receipt per copy for the school privacy contact (audited)',
  })
  @ApiOkResponse({ type: LocalePolicyRightsCaseDto })
  read(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
  ): Promise<LocalePolicyRightsCaseDto> {
    const actor = localePolicyActor(req);
    return this.erasure.read(actor, id, school.organization_id);
  }

  @Post(':id/erasure-plan')
  @UseGuards(LocalePolicyCapabilityGuard)
  @LocalePolicyOperation('PRIVACY_ERASURE_PLAN_APPROVE')
  @LocalePolicyIntentHeader()
  @ApiOperation({
    summary:
      'Approve the erasure plan: one work item per copy and history class',
  })
  @ApiCreatedResponse({ type: LocalePolicyRightsCaseDto })
  @ApiConflictResponse({ description: 'LOCALE.CASE_NOT_READY' })
  approve(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicyErasureActionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyRightsCaseDto> {
    requireIntentId(key, dto.intent_id);
    const actor = localePolicyActor(req);
    return this.erasure.approve(actor, id, school.organization_id, dto);
  }

  @Post(':id/erasure-plan/execute')
  @UseGuards(LocalePolicyCapabilityGuard)
  @LocalePolicyOperation('PRIVACY_ERASURE_PLAN_EXECUTE')
  @LocalePolicyIntentHeader()
  @ApiOperation({
    summary:
      'Execute pending and failed items; a distinct actor from the approver',
  })
  @ApiCreatedResponse({ type: LocalePolicyRightsCaseDto })
  @ApiConflictResponse({ description: 'LOCALE.ERASURE_PLAN_NOT_APPROVED' })
  execute(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicyErasureActionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyRightsCaseDto> {
    requireIntentId(key, dto.intent_id);
    const actor = localePolicyActor(req);
    return this.erasure.execute(actor, id, school.organization_id, dto);
  }
}
