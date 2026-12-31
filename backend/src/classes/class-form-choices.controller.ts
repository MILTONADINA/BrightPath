import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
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
import {
  requestGrantPrincipalId,
  requestRoleScope,
} from '../common/request-identity';
import { ClassesService } from './classes.service';
import { ListClassesQueryDto } from './dto/list-classes-query.dto';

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
  constructor(private readonly classesService: ClassesService) {}

  @Get('classes')
  @ApiOperation({ summary: 'Classes of the granted school' })
  @ApiOkResponse({ description: 'One page of classes' })
  async classes(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: ListClassesQueryDto,
  ) {
    const result = await this.classesService.findAll(
      requestGrantPrincipalId(req),
      {
        academicYearId: query.academic_year_id,
        teacherId: query.class_teacher_id,
        page: query.page ?? 1,
        limit: query.limit ?? 25,
        grantedSchools: requestRoleScope(req).organizationIds,
      },
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('grade-levels')
  @ApiOperation({ summary: 'Grade levels of the granted school' })
  @ApiOkResponse({ description: 'Grade levels in level order' })
  gradeLevels(@Req() req: SchoolCapabilityRequest) {
    return this.classesService.findAllGradeLevels(
      requestGrantPrincipalId(req),
      requestRoleScope(req).organizationIds,
    );
  }
}
