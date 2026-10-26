import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ParentsProfileService } from './parents-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSchoolPrincipalAccess,
  assertStudentClassInfoAccess,
} from './parents-access-scope.helper';
import { RelationshipAuthorizedOrganizationParams } from '../auth/relationship-authorized-organization.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

// R62-04: the parent messaging compose needs the child's class teacher + the
// school principal to resolve a recipient. The resolution logic already existed
// in ParentsProfileService but was never exposed by a route, so the portal's
// calls 404'd and every parent-to-school Send failed. These two routes expose
// it. Each handler derives authorization from tenant-scoped role rows and an
// actual guardian/teacher relationship before exposing the lookup.
@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsProfileController {
  constructor(
    private readonly profile: ParentsProfileService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('student/:studentId/class-info')
  @Roles(UserRole.PARENT, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: "Get a student's class section + class teacher (parent messaging)",
  })
  async getStudentClassInfo(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    await assertStudentClassInfoAccess(
      this.prisma,
      requireActorId(req.user?.sub),
      tenantId,
      studentId,
    );
    return this.profile.getStudentClassInfo(tenantId, studentId);
  }

  @Get('school/:organizationId/principal')
  @Roles(UserRole.PARENT, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @RelationshipAuthorizedOrganizationParams('organizationId')
  @ApiOperation({ summary: 'Get the school principal (parent messaging)' })
  async getSchoolPrincipal(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    await assertSchoolPrincipalAccess(
      this.prisma,
      requireActorId(req.user?.sub),
      tenantId,
      organizationId,
    );
    return this.profile.getSchoolPrincipal(tenantId, organizationId);
  }
}
