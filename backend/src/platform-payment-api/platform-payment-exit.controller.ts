import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  PlatformPaymentDuty,
  PlatformPaymentOperatorGuard,
} from './platform-payment-operator.guard';
import {
  DraftPlatformExitDto,
  PlatformExitIntentDto,
  PlatformExitParamDto,
  PlatformExitResultDto,
  RecordPlatformReturnDto,
} from './dto/platform-payment-exit.dto';
import { PlatformPaymentParamDto } from './dto/platform-payment.dto';
import { PlatformPaymentExitService } from './platform-payment-exit.service';

/** Signed roster duty plus live operator grant; no support session. */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/payments')
@UseGuards(SupabaseGuard, PlatformPaymentOperatorGuard)
@RequireMfaProof()
@SkipSubscription()
export class PlatformPaymentExitController {
  constructor(private readonly exits: PlatformPaymentExitService) {}

  @PlatformPaymentDuty('platform.payment.exit.draft')
  @ProjectResponseOnto(PlatformExitResultDto)
  @Post(':paymentId/held-exits')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @DurableMutation('platform.payment.held_draft')
  @ApiOperation({ summary: 'Draft the exit of a held platform payment' })
  @ApiOkResponse({ type: PlatformExitResultDto })
  @ApiForbiddenResponse({ description: 'Live platform operator only' })
  @ApiConflictResponse({ description: 'The exit is not offered' })
  draft(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformPaymentParamDto,
    @Body() dto: DraftPlatformExitDto,
  ) {
    return this.exits.draft(
      requestGrantPrincipalId(req),
      params.paymentId,
      dto,
    );
  }

  @PlatformPaymentDuty('platform.payment.exit.approve')
  @ProjectResponseOnto(PlatformExitResultDto)
  @Post('held-exits/:exitId/approval')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @DurableMutation('platform.payment.held_approve')
  @ApiOperation({ summary: 'Approve a drafted exit as a second operator' })
  @ApiOkResponse({ type: PlatformExitResultDto })
  @ApiForbiddenResponse({ description: 'Live platform operator only' })
  @ApiConflictResponse({ description: 'Refused, including the drafter' })
  approve(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformExitParamDto,
    @Body() _dto: PlatformExitIntentDto,
  ) {
    return this.exits.approve(requestGrantPrincipalId(req), params.exitId);
  }

  @PlatformPaymentDuty('platform.payment.exit.draft')
  @ProjectResponseOnto(PlatformExitResultDto)
  @Post('held-exits/:exitId/return')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @DurableMutation('platform.payment.held_return')
  @ApiOperation({ summary: 'Record that owed money was returned' })
  @ApiOkResponse({ type: PlatformExitResultDto })
  @ApiForbiddenResponse({ description: 'Live platform operator only' })
  @ApiConflictResponse({ description: 'No approved return is open' })
  recordReturn(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformExitParamDto,
    @Body() dto: RecordPlatformReturnDto,
  ) {
    return this.exits.recordReturn(
      requestGrantPrincipalId(req),
      params.exitId,
      dto.provider_return_ref,
    );
  }
}
