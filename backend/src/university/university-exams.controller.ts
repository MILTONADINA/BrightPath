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
import { Request } from 'express';
import { UniversityExamsService } from './university-exams.service';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AssignTertiaryInvigilatorDto,
  CreateExamPeriodDto,
  CreateExamRegistrationDto,
  CreateExamTimetableDto,
  CreateExamVenueDto,
  ListExamRegistrationsQueryDto,
} from './dto/university-exams.dto';

const EXAM_ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
  UserRole.EXAM_OFFICER,
  UserRole.DEAN,
  UserRole.VICE_CHANCELLOR,
] as const;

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
  constructor(
    private readonly exams: UniversityExamsService,
    private readonly venues: UniversityExamVenuesService,
  ) {}

  // ---- Periods ----
  @Get('periods')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam periods' })
  @ApiResponse({ status: 200, description: 'Exam periods returned' })
  listPeriods(@Req() req: Request, @Query('semesterId') semesterId?: string) {
    return this.exams.listPeriods(req.user?.sub ?? '', semesterId);
  }

  @Post('periods')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tertiary exam period' })
  @ApiResponse({ status: 201, description: 'Exam period created' })
  @ApiResponse({ status: 404, description: 'Semester not found for tenant' })
  createPeriod(@Body() dto: CreateExamPeriodDto, @Req() req: Request) {
    return this.exams.createPeriod(req.user?.sub ?? '', dto);
  }

  // ---- Registrations ----
  @Get('registrations')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam registrations' })
  @ApiResponse({ status: 200, description: 'Registrations returned' })
  listRegistrations(
    @Query() query: ListExamRegistrationsQueryDto,
    @Req() req: Request,
  ) {
    return this.exams.listRegistrations(req.user?.sub ?? '', query);
  }

  @Post('registrations')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a course for a tertiary exam period' })
  @ApiResponse({ status: 201, description: 'Registration created' })
  @ApiResponse({ status: 409, description: 'Already registered' })
  createRegistration(
    @Body() dto: CreateExamRegistrationDto,
    @Req() req: Request,
  ) {
    return this.exams.createRegistration(req.user?.sub ?? '', dto);
  }

  // ---- Timetable ----
  @Get('timetable')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam timetable entries' })
  @ApiResponse({ status: 200, description: 'Timetable entries returned' })
  listTimetable(
    @Req() req: Request,
    @Query('examPeriodId') examPeriodId?: string,
  ) {
    return this.exams.listTimetable(req.user?.sub ?? '', examPeriodId);
  }

  @Post('timetable')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tertiary exam timetable entry' })
  @ApiResponse({ status: 201, description: 'Timetable entry created' })
  createTimetableEntry(
    @Body() dto: CreateExamTimetableDto,
    @Req() req: Request,
  ) {
    return this.exams.createTimetableEntry(req.user?.sub ?? '', dto);
  }

  // ---- Venues ----
  @Get('venues')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam venues' })
  @ApiResponse({ status: 200, description: 'Venues returned' })
  listVenues(@Req() req: Request) {
    return this.venues.listVenues(req.user?.sub ?? '');
  }

  @Post('venues')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tertiary exam venue' })
  @ApiResponse({ status: 201, description: 'Venue created' })
  createVenue(@Body() dto: CreateExamVenueDto, @Req() req: Request) {
    return this.venues.createVenue(req.user?.sub ?? '', dto);
  }

  // ---- Invigilators ----
  @Post('invigilators')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Assign an invigilator to a tertiary exam slot' })
  @ApiResponse({ status: 201, description: 'Invigilator assigned' })
  @ApiResponse({ status: 409, description: 'Already assigned' })
  assignInvigilator(
    @Body() dto: AssignTertiaryInvigilatorDto,
    @Req() req: Request,
  ) {
    return this.venues.assignInvigilator(req.user?.sub ?? '', dto);
  }
}
