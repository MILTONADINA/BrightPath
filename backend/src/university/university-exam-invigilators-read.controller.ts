import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { ListInvigilatorsQueryDto } from './dto/university-exam-invigilator-list.dto';

const EXAM_ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
  UserRole.EXAM_OFFICER,
  UserRole.DEAN,
  UserRole.VICE_CHANCELLOR,
] as const;

/**
 * UniversityExamInvigilatorsReadController — GET listing of tertiary-exam
 * invigilator assignments. Routed under /university/exams to match the portal
 * tertiary-exams.ts service. Tenant is resolved from the JWT subject.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamInvigilatorsReadController {
  constructor(
    private readonly invigilators: UniversityExamInvigilatorsReadService,
  ) {}

  @Get('invigilators')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam invigilator assignments' })
  @ApiResponse({ status: 200, description: 'Invigilator assignments returned' })
  listInvigilators(
    @Query() query: ListInvigilatorsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.invigilators.listInvigilators(
      universityAuthorizationContext(req),
      query.timetableId,
      query.status,
    );
  }
}
