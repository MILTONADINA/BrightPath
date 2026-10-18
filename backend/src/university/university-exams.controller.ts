import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityExamsService } from './university-exams.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  CreateExamPeriodDto,
  CreateExamRegistrationDto,
  CreateExamTimetableDto,
  ListExamRegistrationsQueryDto,
} from './dto/university-exams.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * UniversityExamsController — tertiary (university/college) exam periods,
 * registrations, timetable, venues and invigilators. Routes under
 * /university/exams/* match the portal tertiary-exams.ts service. Tenant is
 * resolved inside each service from the JWT subject.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamsController {
  constructor(private readonly exams: UniversityExamsService) {}

  // ---- Periods ----
  @Get('periods')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam periods' })
  @ApiResponse({ status: 200, description: 'Exam periods returned' })
  listPeriods(
    @Req() req: RoleScopedRequest,
    @Query('semesterId') semesterId?: string,
  ) {
    return this.exams.listPeriods(
      universityAuthorizationContext(req),
      semesterId,
    );
  }

  @Post('periods')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tertiary exam period' })
  @ApiResponse({ status: 201, description: 'Exam period created' })
  @ApiResponse({ status: 404, description: 'Semester not found for tenant' })
  createPeriod(
    @Body() dto: CreateExamPeriodDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exams.createPeriod(universityAuthorizationContext(req), dto);
  }

  // ---- Registrations ----
  @Get('registrations')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam registrations' })
  @ApiResponse({ status: 200, description: 'Registrations returned' })
  listRegistrations(
    @Query() query: ListExamRegistrationsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exams.listRegistrations(
      universityAuthorizationContext(req),
      query,
    );
  }

  @Post('registrations')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a course for a tertiary exam period' })
  @ApiResponse({ status: 201, description: 'Registration created' })
  @ApiResponse({ status: 409, description: 'Already registered' })
  createRegistration(
    @Body() dto: CreateExamRegistrationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exams.createRegistration(
      universityAuthorizationContext(req),
      dto,
    );
  }

  // ---- Timetable ----
  @Get('timetable')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam timetable entries' })
  @ApiResponse({ status: 200, description: 'Timetable entries returned' })
  listTimetable(
    @Req() req: RoleScopedRequest,
    @Query('examPeriodId') examPeriodId?: string,
  ) {
    return this.exams.listTimetable(
      universityAuthorizationContext(req),
      examPeriodId,
    );
  }

  @Post('timetable')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tertiary exam timetable entry' })
  @ApiResponse({ status: 201, description: 'Timetable entry created' })
  createTimetableEntry(
    @Body() dto: CreateExamTimetableDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.exams.createTimetableEntry(
      universityAuthorizationContext(req),
      dto,
    );
  }
}
