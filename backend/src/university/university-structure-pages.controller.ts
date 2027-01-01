import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';
import {
  FacultyPickerQueryDto,
  StructureOptionsPageDto,
} from './dto/managed-structure.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { UniversityPageQueryDto } from './dto/university-page.dto';
import { UniversityStructurePagesService } from './university-structure-pages.service';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university/structure')
@UseGuards(SupabaseGuard, UniversityCourseCatalogueGuard)
export class UniversityStructurePagesController {
  constructor(private readonly pages: UniversityStructurePagesService) {}

  @Get('faculties')
  @ApiOkResponse({ type: StructureOptionsPageDto })
  @CourseDuties('academic.structure.manage')
  @ApiOperation({
    summary: 'Get a keyset page of managed schools or faculties',
  })
  faculties(
    @Req() req: RoleScopedRequest,
    @Query() query: FacultyPickerQueryDto,
  ) {
    const tenant = requireTenantId(req.user?.tenant_id);
    const schools = req.organizationScope?.organizationIds ?? [];
    return query.kind === 'schools'
      ? this.pages.schools(tenant, query, schools)
      : this.pages.faculties(tenant, query, schools);
  }

  @Get('departments')
  @ApiOkResponse({ type: StructureOptionsPageDto })
  @CourseDuties('academic.structure.manage')
  @ApiOperation({ summary: 'Get a keyset page of active departments' })
  departments(
    @Req() req: RoleScopedRequest,
    @Query() query: UniversityPageQueryDto,
  ) {
    return this.pages.departments(
      requireTenantId(req.user?.tenant_id),
      query,
      req.organizationScope?.organizationIds ?? [],
    );
  }
}
