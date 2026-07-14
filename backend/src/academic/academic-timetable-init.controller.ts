import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AcademicTimetableInitService } from './academic-timetable-init.service';
import { TimetableInitQueryDto } from './dto/academic-timetable-init.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const GEN_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;

/** Bootstrap aggregate for the timetable auto-generator. */
@ApiTags('Academic Timetable')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/timetable')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicTimetableInitController {
  constructor(private readonly service: AcademicTimetableInitService) {}

  @Get('init-data')
  @Roles(...GEN_ROLES)
  @ApiOperation({
    summary:
      'Class sections, courses, teachers and rooms for timetable auto-generation',
  })
  initData(
    @Query() query: TimetableInitQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.initData(req.user.sub, query);
  }
}
