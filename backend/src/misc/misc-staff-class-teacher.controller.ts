import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';
import { StaffImportAssignClassTeacherDto } from './dto/misc-staff-import.dto';

/**
 * Grant-rewire review F4 (OWNER-GRANT-001): assigning a class teacher widens
 * the teacher-assigned cohort, so it is admitted by the role-grant store
 * (BP-ACADEMIC-ASSIGNMENT-001, school administrator) and confined to the
 * granted leaf schools, never by a user_roles label.
 */
@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('imports/staff')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class MiscStaffClassTeacherController {
  constructor(private readonly write: MiscStaffImportWriteService) {}

  @Post('assign-class-teacher')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Assign a class teacher to an active class section of a granted school',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'MiscStaffImportController_assignClassTeacher',
  })
  @ApiOkResponse({ description: 'The class section id' })
  @ApiNotFoundResponse({
    description:
      'No such active section in scope, or no eligible staff member of its school',
  })
  assignClassTeacher(
    @Body() dto: StaffImportAssignClassTeacherDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return this.write.assignClassTeacher(
      requestTenantId(req),
      requestRoleScope(req),
      dto,
      requestActorId(req),
    );
  }
}
