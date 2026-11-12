import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GuardiansService } from './guardians.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { GuardianListQueryDto } from './dto/guardian-list-query.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { operationDisabled } from '../identity/identity-requirement-gate';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Guardians')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('guardians')
@UseGuards(SupabaseGuard, RolesGuard)
export class GuardiansController {
  constructor(private readonly guardiansService: GuardiansService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new guardian' })
  create(
    @Body() createGuardianDto: CreateGuardianDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.create(
      createGuardianDto,
      tenantId,
      req.organizationScope,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all guardians for an organization' })
  findAll(@Query() query: GuardianListQueryDto, @Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.findAll(
      tenantId,
      query.organizationId,
      query,
      req.organizationScope,
    );
  }

  @Get('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get guardians for a specific student' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.findByStudentId(
      studentId,
      tenantId,
      requireActorId(req.user?.sub),
      req.authorizedRoleRows ?? [],
    );
  }

  /**
   * O-21-2 / FR-005 / FR-010 (feature 21): lookup by contact is an enumeration
   * and merge path, so this legacy route answers the registered disabled
   * response before any read until the contract step removes it.
   */
  @Get('phone/:phone')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Disabled: guardian lookup by phone (O-21-2)' })
  findByPhone(
    @Param('phone') _phone: string,
    @Req() _req: RoleScopedRequest,
  ): never {
    throw operationDisabled();
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get a guardian by ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.findOne(id, tenantId, req.organizationScope);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a guardian record' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateGuardianDto: UpdateGuardianDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.update(
      id,
      tenantId,
      updateGuardianDto,
      req.organizationScope,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a guardian record' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.remove(id, tenantId, req.organizationScope);
  }
}
