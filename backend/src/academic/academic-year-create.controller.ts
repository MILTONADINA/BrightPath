import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicYearsService } from './academic-years.service';
import { CreateAcademicYearDto } from './dto/academic.dto';
import { assertCoversEveryTenantSchool } from './academic-year-tenant-authority.helper';

/**
 * Academic year creation (BP-ACADEMIC-CALENDAR-001). Admitted by the
 * role-grant store, the same capability as the calendar versions that need
 * the year (OWNER-GRANT-001; the school administrator holds it), never by a
 * user_roles label. A year is tenant-shared, so the granted schools must cover
 * every leaf school of the tenant (assertCoversEveryTenantSchool).
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-CALENDAR-001')
export class AcademicYearCreateController {
  constructor(
    private readonly yearsService: AcademicYearsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('years')
  @ApiOperation({
    summary: 'Create a new academic year',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'AcademicController_createYear',
  })
  @ApiResponse({ status: 201, description: 'Academic year created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 403,
    description:
      'OPERATION.NOT_PERMITTED when the granted schools do not cover every school of the tenant',
  })
  async createYear(
    @Body() data: CreateAcademicYearDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    const tenantId = requestTenantId(req);
    await assertCoversEveryTenantSchool(
      this.prisma,
      tenantId,
      requestRoleScope(req),
    );
    // tenant_id is the caller's session tenant, never a body-supplied value.
    return this.yearsService.create({
      tenant_id: tenantId,
      name: data.name,
      start_date: data.start_date,
      end_date: data.end_date,
      is_current: data.is_current,
      status: data.status,
    });
  }
}
