import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import {
  TertiaryJoinWaitlistDto,
  TertiaryReleasePlaceDto,
  TertiaryWaitlistResponseDto,
} from './dto/tertiary-waitlist.dto';
import { TertiaryWaitlistResponseService } from './tertiary-waitlist-response.service';
import { TertiaryWaitlistReleaseService } from './tertiary-waitlist-release.service';
import { TertiaryWaitlistService } from './tertiary-waitlist.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryWaitlistJoinView,
  TertiaryWaitlistReleaseView,
  TertiaryWaitlistResponseView,
} from './dto/tertiary-admission-response.dto';

/** Bounded waitlist offers under an explicit fairness policy (FR-006). */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryWaitlistController {
  constructor(
    private readonly waitlist: TertiaryWaitlistService,
    private readonly releases: TertiaryWaitlistReleaseService,
    private readonly waitlistResponses: TertiaryWaitlistResponseService,
  ) {}

  @Post('waitlists/:id/positions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.waitlist.manage'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Place a waitlisted application on the offering waitlist',
  })
  @ApiCreatedResponse({
    type: TertiaryWaitlistJoinView,
    description: 'Waitlist position recorded (or replayed)',
  })
  join(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryJoinWaitlistDto,
  ) {
    return this.waitlist.join(tertiaryActor(req), id, dto);
  }

  @Post('waitlists/:id/offers')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.waitlist.manage'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Release one place: at most one current bounded offer',
  })
  @ApiOkResponse({
    type: TertiaryWaitlistReleaseView,
    description:
      'Offer issued, or the winning offer when another worker issued it',
  })
  @ApiResponse({
    status: 409,
    description:
      'TERTIARY.WAITLIST.NO_CURRENT_OFFER or TERTIARY.POLICY.MISSING',
  })
  release(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryReleasePlaceDto,
  ) {
    return this.releases.release(tertiaryActor(req), id, dto);
  }

  @Post('waitlists/offers/:id/responses')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.waitlist.manage'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record the response to a waitlist offer (idempotent; 409 when expired)',
  })
  @ApiOkResponse({
    type: TertiaryWaitlistResponseView,
    description: 'Waitlist offer response recorded (or replayed)',
  })
  @ApiResponse({ status: 409, description: 'TERTIARY.OFFER.EXPIRED' })
  respond(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryWaitlistResponseDto,
  ) {
    return this.waitlistResponses.respond(tertiaryActor(req), id, dto);
  }
}
