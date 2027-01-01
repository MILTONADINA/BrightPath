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
import { scopeCoversOrganization } from '../common/organization-scope.helper';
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
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001). Purpose-specific recipient
 * relationship routes. Authority is the stored communication.dispatch grant of the learner's school,
 * never a role label or a caller-supplied recipient list.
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
  @Roles()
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
      actingScope(req, dto.organization_id),
      dto,
      req.user?.sessionId ?? null,
    );
  }

  @Patch(':id')
  @Roles()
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
      actingScope(req, dto.organization_id),
      id,
      dto,
      req.user?.sessionId ?? null,
    );
  }

  @Get('dispatchable')
  @Roles()
  @AdmitsSchoolGrant('communication.dispatch')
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

/** The acting school: one the grant covers, and nothing outside it. */
export function actingScope(req: RoleScopedRequest, organizationId: string) {
  const held = scopeOf(req);
  if (!scopeCoversOrganization(held, organizationId)) {
    throw new ForbiddenException('Recipient relationship school refused');
  }
  return { tenantWide: false, organizationIds: [organizationId] };
}

export function scopeOf(req: RoleScopedRequest) {
  if (!req.organizationScope) {
    throw new ForbiddenException('Recipient relationship scope is unavailable');
  }
  return req.organizationScope;
}
