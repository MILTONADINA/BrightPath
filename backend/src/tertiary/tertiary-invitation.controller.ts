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
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryInviteAlumniDto,
  TertiaryInvitationActionDto,
} from './dto/tertiary-graduation.dto';
import { TertiaryInvitationCloseService } from './tertiary-invitation-close.service';
import { TertiaryInvitationDispatchService } from './tertiary-invitation-dispatch.service';
import { TertiaryInvitationService } from './tertiary-invitation.service';
import { TertiaryAlumniInvitationView } from './dto/tertiary-graduation-response.dto';

/** Alumni invitation lifecycle: bounded purpose/recipient/channel, withdrawable before dispatch. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryInvitationController {
  constructor(
    private readonly invitations: TertiaryInvitationService,
    private readonly closes: TertiaryInvitationCloseService,
    private readonly dispatches: TertiaryInvitationDispatchService,
  ) {}

  @Post('alumni-invitations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.alumni.invite'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Queue an alumni invitation under the approved purpose, recipient and channel',
  })
  @ApiCreatedResponse({
    type: TertiaryAlumniInvitationView,
    description: 'Invitation queued (or replayed)',
  })
  invite(@Req() req: RoleScopedRequest, @Body() dto: TertiaryInviteAlumniDto) {
    return this.invitations.invite(tertiaryActor(req), dto);
  }

  @Post('alumni-invitations/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.alumni.invite'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Withdraw a queued invitation before dispatch' })
  @ApiOkResponse({
    type: TertiaryAlumniInvitationView,
    description: 'Invitation withdrawn (or already withdrawn)',
  })
  withdraw(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryInvitationActionDto,
  ) {
    return this.closes.close(tertiaryActor(req), id, dto, 'WITHDRAWN');
  }

  @Post('alumni-invitations/:id/decline')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.alumni.invite'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Record that the invitation was declined (creates no grant)',
  })
  @ApiOkResponse({
    type: TertiaryAlumniInvitationView,
    description: 'Invitation declined (or already declined)',
  })
  decline(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryInvitationActionDto,
  ) {
    return this.closes.close(tertiaryActor(req), id, dto, 'DECLINED');
  }

  @Post('alumni-invitations/:id/dispatch')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.alumni.invite'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Dispatch a queued invitation; denied after withdrawal; replays send once',
  })
  @ApiOkResponse({
    type: TertiaryAlumniInvitationView,
    description: 'Invitation dispatched (or already dispatched)',
  })
  @ApiResponse({
    status: 409,
    description:
      'TERTIARY.INVITATION.WITHDRAWN or TERTIARY.PROVIDER.UNCONFIGURED',
  })
  dispatch(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryInvitationActionDto,
  ) {
    return this.dispatches.dispatch(tertiaryActor(req), id, dto);
  }
}
