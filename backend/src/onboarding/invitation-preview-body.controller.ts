import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import {
  Feature96InvitationPreviewDto,
  Feature96InvitationPreviewResponseDto,
} from './dto/invitation-preview-body.dto';
import { InvitationPreviewBodyService } from './invitation-preview-body.service';

/** Target pre-principal preview route; the token is in the body (O-96-3). */
@ApiTags('Onboarding')
@Controller('onboarding')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class InvitationPreviewBodyController {
  constructor(private readonly service: InvitationPreviewBodyService) {}

  @Post('invitation/preview')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Cache-Control', 'no-store')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Preview an invitation (generic when invalid)' })
  @ApiOkResponse({ type: Feature96InvitationPreviewResponseDto })
  @ApiBadRequestResponse({ description: 'Malformed token' })
  @ApiTooManyRequestsResponse({ description: 'Rate limited' })
  preview(@Body() dto: Feature96InvitationPreviewDto) {
    return this.service.preview(dto.token);
  }
}
