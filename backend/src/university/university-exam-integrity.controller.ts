import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamIntegrityService } from './university-exam-integrity.service';
import { UniversityExamCustodyService } from './university-exam-custody.service';
import {
  ListIntegrityIncidentsQueryDto,
  RecordCustodyGapDto,
  RecordIntegrityIncidentDto,
} from './dto/university-exam-integrity.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamCustodyGapView,
  UniversityExamIntegrityIncidentView,
} from './dto/university-exam-integrity-response.dto';

/** Integrity incidents are restricted to senior authority (FR-018). */
const INCIDENT_READ_ROLES = [UserRole.VICE_CHANCELLOR, UserRole.DEAN] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamIntegrityController {
  constructor(
    private readonly integrity: UniversityExamIntegrityService,
    private readonly custody: UniversityExamCustodyService,
  ) {}

  @Post('integrity/incidents')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INTEGRITY_DECIDE')
  @ApiOperation({
    summary: 'Record an integrity suspicion or a denied substitution (FR-018)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamIntegrityIncidentView,
    description: 'Incident recorded',
  })
  recordIncident(
    @Body() dto: RecordIntegrityIncidentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.integrity.recordIncident(
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Get('timetable/:id/integrity-incidents')
  @Roles(...INCIDENT_READ_ROLES)
  @ApiOperation({
    summary: 'Restricted integrity incident list for a slot (FR-018)',
  })
  @ApiResponse({
    status: 200,
    type: [UniversityExamIntegrityIncidentView],
    description: 'Incident projections, no evidence',
  })
  listIncidents(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListIntegrityIncidentsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.integrity.listIncidents(
      universityAuthorizationContext(req),
      id,
      query.limit,
    );
  }

  @Post('timetable/:id/custody-gaps')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_INTEGRITY_DECIDE')
  @ApiOperation({
    summary:
      'Record an attributable custody gap for an interrupted handover (FR-018)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamCustodyGapView,
    description: 'Custody gap recorded',
  })
  recordCustodyGap(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordCustodyGapDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.custody.recordGap(universityAuthorizationContext(req), id, dto);
  }
}
