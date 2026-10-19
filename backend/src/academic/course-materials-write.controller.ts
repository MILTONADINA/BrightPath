import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CourseMaterialsService } from './course-materials.service';
import { AcademicCreateCourseMaterialDto } from './dto/course-material.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ACADEMIC_COURSE_MATERIAL_WRITE_ROLES } from './academic-course-material-policy.roles';

/**
 * CourseMaterialsWriteController — create/delete course materials.
 * Separate from the read-only academic/materials controller; uploaded_by and
 * tenant_id are derived from the JWT.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@Controller('course-materials')
@UseGuards(SupabaseGuard, RolesGuard)
export class CourseMaterialsWriteController {
  constructor(private readonly service: CourseMaterialsService) {}

  @Post()
  @Roles(...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a course material record' })
  @ApiResponse({ status: 201, description: 'Course material created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'No role row authorizes this' })
  @ApiResponse({
    status: 404,
    description: 'Course, subject or class not found',
  })
  create(@Body() dto: AcademicCreateCourseMaterialDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const uploadedBy = req.user?.sub ?? '';
    return this.service.create(dto, tenantId, uploadedBy);
  }

  @Delete(':id')
  @Roles(...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course material deleted' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.service.remove(id, tenantId, req.user?.sub, req.userRoles);
  }
}
