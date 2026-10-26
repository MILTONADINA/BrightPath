import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiCeremonyErrors } from '../auth/bff-ceremony-errors.helper';
import { BffTransition } from '../auth/bff-transition.decorator';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { InvitationPreviewResponseDto } from './dto/invitation-preview-response.dto';
import {
  BffInvitationAcceptDto,
  BffInvitationPreviewDto,
} from './dto/invitation-ceremony.dto';
import { InvitationCeremonyService } from './invitation-ceremony.service';

/**
 * INV-SEC-030 invitation ceremony routes (ADR-005, AUTH-WEB-AC-006). Browser
 * only: exact Origin and Fetch Metadata, no Authorization header, and the
 * invitation capability in the JSON body, never in a path or query a log could
 * retain. @Public() means no principal is required; @BffTransition() means the
 * ordinary cookie intake defers to the ceremony policy applied in the service.
 */
@ApiTags('Onboarding')
@ApiTooManyRequestsResponse({ description: 'Request rate limit exceeded' })
@Controller('auth/web-session/invitation')
@SkipSubscription()
@Public()
@BffTransition()
export class InvitationCeremonyController {
  constructor(private readonly service: InvitationCeremonyService) {}

  @Post('preview')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiCeremonyErrors('invitationPreview')
  @ApiOperation({ summary: 'Preview a pending invitation by its token' })
  @ApiOkResponse({ type: InvitationPreviewResponseDto })
  preview(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffInvitationPreviewDto,
  ): Promise<InvitationPreviewResponseDto> {
    return this.service.preview(request, response, body);
  }

  @Post('accept')
  @HttpCode(204)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiCeremonyErrors('invitationAccept')
  @ApiOperation({
    summary:
      'Create the invited account with the chosen password and accept the invitation',
  })
  @ApiNoContentResponse()
  async accept(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffInvitationAcceptDto,
  ): Promise<void> {
    await this.service.accept(request, response, body);
  }
}
