import { Controller, Get, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProgramEnrollmentRowDto } from './dto/academic-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * Program Enrollments Controller (academic module)
 * Backs the postgraduate research-project "Student" select for university/TVET
 * tenants. Read-only, JWT-tenant-scoped.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/program-enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProgramEnrollmentsController {
  constructor(private readonly service: ProgramEnrollmentsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @ApiOperation({
    summary: 'List student program enrollments for the current tenant',
  })
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of program enrollments',
    ProgramEnrollmentRowDto,
  )
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: IdKeysetQueryDto,
  ) {
    return this.service.findAll(req.user.sub, query);
  }
}
