import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RecipientLinkService } from './recipient-link.service';
import {
  ChangeRecipientLinkDto,
  EstablishRecipientLinkDto,
  RecipientLinkCheckQueryDto,
  RecipientLinkResponseDto,
} from './dto/comm-recipient-link.dto';
import { RecipientLinkDispatchableResponseDto } from './dto/comm-internal-cron-response.dto';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

export const LINK_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
] as const;

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001). Purpose-specific recipient
 * relationship routes. Authority is the school role plus the learner's school scope,
 * never a caller-supplied recipient list.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/recipient-links')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecipientLinkController {
  constructor(private readonly links: RecipientLinkService) {}

  @Post()
  @Roles(...LINK_ROLES)
  @AdmitsSchoolGrant('communication.dispatch')
  @ApiOperation({
    summary: 'Establish a purpose-specific recipient relationship',
  })
  @ApiOkResponse({ type: RecipientLinkResponseDto })
  establish(
    @Body() dto: EstablishRecipientLinkDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.links.establish(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      scopeOf(req),
      dto,
    );
  }

  @Patch(':id')
  @Roles(...LINK_ROLES)
  @AdmitsSchoolGrant('communication.dispatch')
  @ApiOperation({
    summary: 'Dispute, narrow or revoke a recipient relationship',
  })
  @ApiOkResponse({ type: RecipientLinkResponseDto })
  change(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeRecipientLinkDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.links.change(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      scopeOf(req),
      id,
      dto,
    );
  }

  @Get('dispatchable')
  @Roles(...LINK_ROLES)
  @ApiOperation({
    summary: 'Recheck whether a relationship permits delayed dispatch',
  })
  @ApiOkResponse({ type: RecipientLinkDispatchableResponseDto })
  async dispatchable(
    @Query() query: RecipientLinkCheckQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecipientLinkDispatchableResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const scope = scopeOf(req);
    await this.links.assertLearnerInScope(tenantId, query.learner_ref, scope);
    const dispatchable = await this.links.isDispatchable(
      tenantId,
      query.learner_ref,
      query.person_ref,
      query.purpose,
    );
    return { dispatchable };
  }
}

export function scopeOf(req: RoleScopedRequest) {
  if (!req.organizationScope) {
    throw new ForbiddenException('Recipient relationship scope is unavailable');
  }
  return req.organizationScope;
}
