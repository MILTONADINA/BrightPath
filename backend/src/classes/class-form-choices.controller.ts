import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  requestGrantPrincipalId,
  requestRoleScope,
} from '../common/request-identity';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassFormClassesService } from './class-form-classes.service';
import {
  ClassFormClassesQueryDto,
  ClassFormClassPageDto,
  ClassFormGradeLevelDto,
} from './dto/class-form-choices.dto';

/**
 * P1-3: what the class form shows an administrator who holds the stored
 * BP-ACADEMIC-COHORT-001 school grant: the classes of that school and the
 * grade levels it chooses from. Academic years: GET academic/calendar-years.
 */
@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('classes/form')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-COHORT-001')
export class ClassFormChoicesController {
  constructor(
    private readonly gradeLevelRows: ClassesGradeLevelsService,
    private readonly formClasses: ClassFormClassesService,
  ) {}

  @Get('classes')
  @ApiOperation({ summary: 'Classes of the granted school (max 100 per page)' })
  @ProjectedResponse(ClassFormClassPageDto)
  classes(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: ClassFormClassesQueryDto,
  ) {
    return this.formClasses.findPage(
      requestGrantPrincipalId(req),
      requireTenantId(req.user?.tenant_id),
      requestRoleScope(req).organizationIds,
      query.limit ?? 100,
      query.cursor,
    );
  }

  @Get('grade-levels')
  @ApiOperation({ summary: 'Grade levels of the granted school' })
  @ProjectedResponse(ClassFormGradeLevelDto)
  gradeLevels(@Req() req: SchoolCapabilityRequest) {
    return this.gradeLevelRows.findAllGradeLevels(
      requestGrantPrincipalId(req),
      requestRoleScope(req).organizationIds,
    );
  }
}
