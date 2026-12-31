import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSchoolScope } from '../common/guards/school-scoped-resource.guards';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  StudentPickerPageDto,
  StudentPickerQueryDto,
} from './dto/students-picker.dto';
import { StudentListRead } from './students-list-read.decorator';
import type { StudentsListReadRequest } from './students-list-read.guard';
import { StudentsPickerService } from './students-picker.service';

/** Feature 31 FR-039: the learner picker, admitted like the learner list. */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students/picker')
@UseGuards(SupabaseGuard)
export class StudentsPickerController {
  constructor(private readonly picker: StudentsPickerService) {}

  @Get()
  @StudentListRead()
  @ApiOperation({ summary: 'Learners matching a name, keyset paged' })
  @ProjectedResponse(StudentPickerPageDto)
  list(
    @Request() req: StudentsListReadRequest,
    @Query() query: StudentPickerQueryDto,
  ) {
    return this.picker.list(
      {
        userId: req.user.sub,
        tenantId: requireTenantId(req.user?.tenant_id),
        organizationScope: requestSchoolScope(req),
        authorizedRoleRows: req.authorizedRoleRows,
        grantedSchoolIds: req.studentsListGrantSchools,
      },
      query,
    );
  }
}
