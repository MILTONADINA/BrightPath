import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SettingsDataPrivacyService } from './settings-data-privacy.service';
import { RequestDataDeletionDto } from './dto/data-privacy.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationTenantRootGuard } from '../organization/organization-tenant-root.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

type AuthedReq = Request & { user?: { sub?: string; tenant_id?: string } };

/**
 * Data-privacy (GDPR) writes. Shares the @Controller('settings') prefix.
 * tenant_id always comes from the JWT, so a caller can only ever act on its own
 * tenant. The deletion route records a pending right-to-erasure request — it
 * never performs an immediate, unattended destructive delete.
 */
@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsDataPrivacyController {
  constructor(private readonly service: SettingsDataPrivacyService) {}

  @Post('data-privacy/deletion-request')
  @UseGuards(OrganizationTenantRootGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: "Record a data deletion request for the caller's tenant",
  })
  requestDeletion(@Body() dto: RequestDataDeletionDto, @Req() req: AuthedReq) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.requestDataDeletion(
      tenantId,
      requireActorId(req.user?.sub),
      dto,
    );
  }
}
