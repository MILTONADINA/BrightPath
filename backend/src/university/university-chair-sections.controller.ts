import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateChairSectionDto,
  UpdateChairSectionDto,
} from './dto/university-chair-sections.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const CHAIR_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.PROGRAM_COORDINATOR,
] as const;

/**
 * UniversityChairSectionsController — chair-dashboard course-section writes
 * (create a section, reassign its instructor). Split from the read-only
 * UniversityChairController to keep each file focused.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityChairSectionsController {
  constructor(private readonly service: UniversityChairSectionsService) {}

  @Post('chair/sections')
  @Roles(...CHAIR_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a course section for the department chair' })
  @ApiResponse({ status: 201, description: 'Section created' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Course not found for tenant' })
  createSection(
    @Body() dto: CreateChairSectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createSection(universityAuthorizationContext(req), dto);
  }

  @Patch('chair/sections/:sectionId')
  @Roles(...CHAIR_ROLES)
  @ApiOperation({
    summary: 'Update a course section (e.g. reassign instructor)',
  })
  @ApiParam({ name: 'sectionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Section updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Section not found for tenant' })
  updateSection(
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: UpdateChairSectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.updateSection(
      universityAuthorizationContext(req),
      sectionId,
      dto,
    );
  }
}
