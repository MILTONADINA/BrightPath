import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GuardianLinkAdminGuard } from './guardian-link-admin.guard';
import { GuardianReviewProofGuard } from '../identity/guardian-review-proof.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { GuardiansService } from './guardians.service';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { UpdateGuardianLinkDto } from './dto/update-guardian-link.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Guardians')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('guardians')
@UseGuards(SupabaseGuard)
export class GuardiansLinksController {
  constructor(private readonly guardiansService: GuardiansService) {}

  @Post('link')
  @UseGuards(GuardianReviewProofGuard, GuardianLinkAdminGuard)
  @ApiOperation({ summary: 'Link a guardian to a student' })
  @ApiResponse({
    status: 201,
    description: 'Guardian linked to student successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'No tenant context' })
  linkToStudent(
    @Body() linkDto: LinkGuardianToStudentDto,
    @Req() req: RoleScopedRequest,
  ) {
    linkDto.tenant_id = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.linkToStudent(
      linkDto,
      req.organizationScope,
      requestGrantPrincipalId(req),
    );
  }

  @Delete('link/:studentId/:guardianId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Unlink a guardian from a student' })
  @ApiResponse({ status: 200, description: 'Guardian unlinked from student' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Link not found' })
  unlinkFromStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('guardianId', ParseUUIDPipe) guardianId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.unlinkFromStudent(
      studentId,
      guardianId,
      tenantId,
      req.organizationScope,
    );
  }

  @Get(':guardianId/students')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List students linked to a guardian (parent)' })
  @ApiResponse({ status: 200, description: 'Linked students returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findStudentsByGuardian(
    @Param('guardianId', ParseUUIDPipe) guardianId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.findStudentsByGuardian(
      guardianId,
      tenantId,
      req.organizationScope,
    );
  }

  @Delete('link/:linkId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a guardian-student link by id' })
  @ApiResponse({ status: 200, description: 'Guardian-student link deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Link not found' })
  deleteLinkById(
    @Param('linkId', ParseUUIDPipe) linkId: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.deleteLinkById(
      linkId,
      tenantId,
      req.organizationScope,
    );
  }

  @Patch('link/:linkId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a guardian-student link' })
  @ApiResponse({ status: 200, description: 'Guardian-student link updated' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Link not found' })
  updateLink(
    @Param('linkId', ParseUUIDPipe) linkId: string,
    @Body() updateData: UpdateGuardianLinkDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.guardiansService.updateStudentGuardianLink(
      linkId,
      tenantId,
      updateData,
      req.organizationScope,
    );
  }
}
