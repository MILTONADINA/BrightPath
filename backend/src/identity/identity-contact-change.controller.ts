import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { ContactChangeGate } from './identity-contact-change.guard';
import { IdentityContactChangeService } from './identity-contact-change.service';
import {
  IdentityContactChangeCurrentDto,
  IdentityContactChangeProveNewDto,
  IdentityContactChangeProveOldDto,
  IdentityContactChangeStartDto,
  IdentityContactChangeViewDto,
} from './dto/identity-account.dto';

/**
 * US-21.4 / FR-014 / FR-027: the caller's own contact change. Self-scoped
 * (SkipRoles): the principal is the verified session subject. Guard order on
 * every route: release gate, then fresh re-authentication within the
 * REAUTH_FRESHNESS_WINDOW (FR-027 c), then the handler.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Re-authentication required' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'Operation disabled (uniform)' })
@ApiUnprocessableEntityResponse({ description: 'Neutral proof refusal' })
@Controller('identity/contact-changes')
@UseGuards(SupabaseGuard, RolesGuard, ContactChangeGate, RecentReauthGuard)
@SkipRoles()
export class IdentityContactChangeController {
  constructor(private readonly changes: IdentityContactChangeService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Open one contact change and send proof codes' })
  @ApiAcceptedResponse({ type: IdentityContactChangeViewDto })
  @ApiConflictResponse({
    description: 'Open change exists or intent reused with other content',
  })
  @ApiTooManyRequestsResponse({ description: 'Verification budget spent' })
  start(
    @Body() body: IdentityContactChangeStartDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.changes.start(req, body);
  }

  @Get('current')
  @ApiOperation({ summary: "The caller's one open contact change, if any" })
  @ApiOkResponse({ type: IdentityContactChangeCurrentDto })
  current(@Req() req: RoleScopedRequest) {
    return this.changes.current(req);
  }

  @Post(':id/prove-old')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Prove the old channel with its single-use code' })
  @ApiOkResponse({ type: IdentityContactChangeViewDto })
  proveOld(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityContactChangeProveOldDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.changes.proveOld(req, id, body);
  }

  @Post(':id/prove-new')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Prove the new channel and complete (revokes other sessions)',
  })
  @ApiOkResponse({ type: IdentityContactChangeViewDto })
  proveNew(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityContactChangeProveNewDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.changes.proveNew(req, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an open change before the new proof' })
  @ApiOkResponse({ type: IdentityContactChangeViewDto })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.changes.cancel(req, id);
  }
}
