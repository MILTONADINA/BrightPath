import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { AcademicListPageQueryDto } from './dto/academic-list-page.dto';
import { ProgramEnrollmentsPageResponseDto } from './dto/academic-list-response.dto';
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
  @ApiResponse({
    status: 200,
    description: 'Page: { data, meta: { total, limit, hasMore, nextCursor } }',
    type: ProgramEnrollmentsPageResponseDto,
  })
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: AcademicListPageQueryDto,
  ) {
    return this.service.findAll(req.user.sub, query);
  }
}
