import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  ControlCohortChangeDto,
  ControlCohortChangeResponseDto,
} from './release-authority-cohort.dto';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import {
  assertControlActor,
  controlEffect,
  operatorSession,
} from './release-authority-control.transport.helper';
/** D-CP-8: signer class is always classified by the server, never this body. */
@ApiTags('Release Authority')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'RELEASE_AUTHORITY_* refusal' })
@Controller('release-authority')
@UseGuards(SupabaseGuard)
export class ReleaseAuthorityCohortController {
  constructor(private readonly control: ReleaseAuthorityControlService) {}
  @Post('cohorts/changes')
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Apply a signed cohort revision under installed boot policy v4',
  })
  @ApiCreatedResponse({ type: ControlCohortChangeResponseDto })
  @ProjectResponseOnto(ControlCohortChangeResponseDto)
  async changeCohort(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ControlCohortChangeDto,
  ) {
    assertControlActor(req, dto.actor_ref);
    return controlEffect(
      await this.control.changeCohort(
        operatorSession(req),
        dto.document,
        dto.membership,
        dto,
      ),
    );
  }
}
