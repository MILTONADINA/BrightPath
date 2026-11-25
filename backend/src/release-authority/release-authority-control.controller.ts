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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  ControlAdmissionDto,
  ControlIntentIdParamDto,
  ControlTransitionDto,
  intentOf,
  toTransitionRequest,
} from './release-authority-control.dto';
import {
  ControlAdmissionResponseDto,
  ControlIntentResponseDto,
  ControlTransitionResponseDto,
} from './release-authority-control-response.dto';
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
 * an authenticated operator session and a projected success body. It adds no
 * authority of its own: ReleaseAuthorityControlService (session binding, owner
 * act) and the durable store transaction (edge, root-signed WIDEN receipt,
 * monotonic fence, compare-and-set on row_version) make every decision. With no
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
  @ApiOperation({ summary: 'Admit signed artifact evidence; never activates' })
  @ApiCreatedResponse({ type: ControlAdmissionResponseDto })
  @ProjectResponseOnto(ControlAdmissionResponseDto)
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
  @ApiOperation({ summary: 'Admit signed profile evidence as DISABLED' })
  @ApiCreatedResponse({ type: ControlAdmissionResponseDto })
  @ProjectResponseOnto(ControlAdmissionResponseDto)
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
  @ApiOperation({ summary: 'Move one activation along an ADR-007 edge' })
  @ApiOkResponse({ type: ControlTransitionResponseDto })
  @ProjectResponseOnto(ControlTransitionResponseDto)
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
  @ApiOperation({ summary: 'Recover to an admitted successor (anti-rollback)' })
  @ApiOkResponse({ type: ControlTransitionResponseDto })
  @ProjectResponseOnto(ControlTransitionResponseDto)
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
  @ApiOperation({ summary: 'Resolve one intent receipt for its principal' })
  @ApiOkResponse({ type: ControlIntentResponseDto })
  @ProjectResponseOnto(ControlIntentResponseDto)
  async lookup(
    @Req() req: AuthenticatedRequest,
    @Param() params: ControlIntentIdParamDto,
  ) {
    return controlEffect(
      await this.control.lookup(operatorSession(req), params.intentId),
    );
  }
}
