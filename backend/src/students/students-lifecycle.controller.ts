import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StudentsService } from './students.service';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  requestSchoolScope,
  StudentSchoolScopeGuard,
} from '../common/guards/school-scoped-resource.guards';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';

/** Student record update / status / delete (split from StudentsController). */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsLifecycleController {
  constructor(private readonly studentsService: StudentsService) {}

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a student record' })
  @ApiStudentScopeResponses('Student updated')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateStudentDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.update(
      id,
      data,
      req.user.sub,
      requestSchoolScope(req),
    );
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @UseGuards(StudentSchoolScopeGuard)
  @ApiOperation({ summary: 'Update a student status' })
  @ApiStudentScopeResponses('Student status updated')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentStatusDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.updateStatus(id, dto.status, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @UseGuards(StudentSchoolScopeGuard)
  @ApiOperation({ summary: 'Delete a student record' })
  @ApiStudentScopeResponses('Student deleted')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.remove(id, req.user.sub);
  }
}
