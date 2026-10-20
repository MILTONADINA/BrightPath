import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceOrgMgmtService } from './finance-org-mgmt.service';
import { BillingContactDto } from './dto/billing-contact.dto';
import { AssignInstitutionDto } from './dto/assign-institution.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/organizations')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceOrgMgmtController {
  constructor(private readonly orgs: FinanceOrgMgmtService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get(':orgId/billing-contact')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Get an organization billing contact' })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  getBillingContact(
    @Req() req: RoleScopedRequest,
    @Param('orgId', ParseUUIDPipe) orgId: string,
  ) {
    return this.orgs.getBillingContact(
      this.sub(req),
      orgId,
      req.organizationScope,
    );
  }

  @Post(':orgId/billing-contact')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Set an organization billing contact' })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  setBillingContact(
    @Req() req: RoleScopedRequest,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: BillingContactDto,
  ) {
    return this.orgs.setBillingContact(
      this.sub(req),
      orgId,
      dto,
      req.organizationScope,
    );
  }

  @Get(':orgId/available-tenants')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Tenants available to add to the organization' })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  availableTenants(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.orgs.availableTenants(orgId);
  }

  @Get(':orgId/institutions')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Institutions currently linked to the organization',
  })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  listInstitutions(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.orgs.listInstitutions(orgId);
  }

  @Post(':orgId/institutions')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Add a tenant (institution) to an organization' })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  addInstitution(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: AssignInstitutionDto,
  ) {
    return this.orgs.addInstitution(orgId, dto);
  }

  @Delete(':orgId/institutions/:tenantId')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Remove a tenant (institution) from an organization',
  })
  @ApiParam({ name: 'orgId', format: 'uuid' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  removeInstitution(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.orgs.removeInstitution(orgId, tenantId);
  }
}
