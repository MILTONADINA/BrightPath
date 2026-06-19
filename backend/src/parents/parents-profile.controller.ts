import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ParentsProfileService } from './parents-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

// R62-04: the parent messaging compose needs the child's class teacher + the
// school principal to resolve a recipient. The resolution logic already existed
// in ParentsProfileService but was never exposed by a route, so the portal's
// calls 404'd and every parent-to-school Send failed. These two routes expose
// it (ParentChildGuard scopes the class-info read to the caller's own child).
@ApiTags('Parents')
@ApiBearerAuth('supabase-jwt')
@Controller('parents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ParentsProfileController {
  constructor(private readonly profile: ParentsProfileService) {}

  @Get('student/:studentId/class-info')
  @Roles(UserRole.PARENT, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary: "Get a student's class section + class teacher (parent messaging)",
  })
  getStudentClassInfo(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profile.getStudentClassInfo(
      req.user?.tenant_id ?? '',
      studentId,
    );
  }

  @Get('school/:organizationId/principal')
  @Roles(UserRole.PARENT, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get the school principal (parent messaging)' })
  getSchoolPrincipal(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profile.getSchoolPrincipal(
      req.user?.tenant_id ?? '',
      organizationId,
    );
  }
}
