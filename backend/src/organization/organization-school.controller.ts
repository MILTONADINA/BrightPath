import { RetiredSchoolRename } from '../tenancy-lifecycle/retired-school-write.guard';
import {
  Controller,
  Patch,
  Put,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  BadRequestException,
  NotFoundException,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { UpdateOrgSchoolDto } from './dto/update-org-school.dto';
import { SuspendSchoolDto } from './dto/suspend-school.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * Write endpoints for a single school (an `organizations` row) in the caller's
 * tenant. Kept separate from OrganizationController to stay within the 150-line
 * controller god-file limit. The service enforces both tenant ownership and the
 * RolesGuard's same-row organization scope against the literal `:id` target.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationSchoolController {
  constructor(
    private readonly schoolWriteService: OrganizationSchoolWriteService,
  ) {}

  @Patch('schools/:id')
  @UseGuards(RetiredSchoolRename)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
  @ApiOperation({ summary: 'Update a school in the caller tenant' })
  @ApiResponse({ status: 200, description: 'School updated successfully' })
  @ApiResponse({
    status: 400,
    description: 'Malformed school id, invalid body or missing tenant context',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({
    status: 404,
    description: 'School not found in the caller tenant',
  })
  async updateSchool(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrgSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    const updated = await this.schoolWriteService.updateSchoolBasic(
      user.tenant_id,
      id,
      dto as unknown as Record<string, unknown>,
      req.organizationScope,
    );
    if (!updated) {
      throw new NotFoundException('School not found');
    }
    return updated;
  }

  @Put('schools/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
  @ApiOperation({
    summary: 'Suspend or reactivate a school in the caller tenant',
  })
  @ApiResponse({ status: 200, description: 'School updated successfully' })
  @ApiResponse({
    status: 400,
    description: 'Malformed school id, invalid body or missing tenant context',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({
    status: 404,
    description: 'School not found in the caller tenant',
  })
  async suspendSchool(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SuspendSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    const updated = await this.schoolWriteService.setSchoolActive(
      user.tenant_id,
      id,
      dto.active,
      dto.metadata,
      req.organizationScope,
    );
    if (!updated) {
      throw new NotFoundException('School not found');
    }
    return updated;
  }
}
