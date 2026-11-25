import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ControlAdmissionDto,
  ControlIntentIdParamDto,
  ControlTransitionDto,
  intentOf,
  toTransitionRequest,
} from './release-authority-control.dto';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import {
  assertControlActor,
  assertOwnerAct,
  controlEffect,
  operatorSession,
} from './release-authority-control.transport.helper';

/**
 * ADR-007 control-plane transport (AC-003 / AC-012 support). The surface is
 * deliberately thin: one route per control-plane operation, a validated DTO,
 * and an authenticated operator session. It adds no authority of its own —
 * every decision is made by ReleaseAuthorityControlService (session binding,
 * owner act) and by the durable store transaction (edge, root-signed WIDEN
 * receipt, monotonic fence, compare-and-set on row_version). With no
 * ControlAuthority adapter installed the module wiring answers null for every
 * session and every route refuses; nothing here can enable it.
 */
@ApiTags('Release Authority')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'RELEASE_AUTHORITY_* refusal' })
@Controller('release-authority')
@UseGuards(SupabaseGuard)
export class ReleaseAuthorityControlController {
  constructor(private readonly control: ReleaseAuthorityControlService) {}

  @Post('manifests/admit-artifact')
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Admit signed artifact evidence; never activates (D-CP-2)',
  })
  async admitArtifact(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ControlAdmissionDto,
  ) {
    assertControlActor(req, dto.actor_ref);
    return controlEffect(
      await this.control.admitArtifact(
        operatorSession(req),
        dto.document,
        intentOf(dto),
      ),
    );
  }

  @Post('manifests/admit-profile')
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Admit signed profile evidence as DISABLED (D-CP-2)',
  })
  async admitProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ControlAdmissionDto,
  ) {
    assertControlActor(req, dto.actor_ref);
    return controlEffect(
      await this.control.admitProfile(
        operatorSession(req),
        dto.document,
        intentOf(dto),
      ),
    );
  }

  @Post('manifests/transitions')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Move one activation along an ADR-007 section 5 edge',
  })
  async transition(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ControlTransitionDto,
  ) {
    const request = toTransitionRequest(dto);
    assertControlActor(req, request.actor_ref);
    assertOwnerAct(request.from, request.to, dto.owner_act);
    return controlEffect(
      await this.control.transition(operatorSession(req), request),
    );
  }

  @Post('manifests/recover')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Recover to an admitted successor (root key, anti-rollback)',
  })
  async recover(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ControlTransitionDto,
  ) {
    const request = toTransitionRequest(dto);
    assertControlActor(req, request.actor_ref);
    assertOwnerAct(request.from, request.to, dto.owner_act);
    return controlEffect(
      await this.control.recover(operatorSession(req), request),
    );
  }

  @Get('intents/:intentId')
  @ApiOperation({
    summary: 'Resolve one intent receipt for its original principal (D-CP-6)',
  })
  async lookup(
    @Req() req: AuthenticatedRequest,
    @Param() params: ControlIntentIdParamDto,
  ) {
    return controlEffect(
      await this.control.lookup(operatorSession(req), params.intentId),
    );
  }
}
