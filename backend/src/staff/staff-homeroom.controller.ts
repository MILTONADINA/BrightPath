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
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StaffHomeroomService } from './staff-homeroom.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** Homeroom (class-teacher) membership checks for staff. */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffHomeroomController {
  constructor(private readonly service: StaffHomeroomService) {}

  @Get(':id/is-homeroom-teacher/:classId')
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'Whether a staff member is the homeroom teacher of a class',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  isHomeroomTeacher(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.isHomeroomTeacher(
      req.user.sub,
      id,
      classId,
      req.authorizedRoleRows ?? [],
    );
  }
}
