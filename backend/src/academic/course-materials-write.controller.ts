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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CourseMaterialsService } from './course-materials.service';
import { AcademicCreateCourseMaterialDto } from './dto/course-material.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ACADEMIC_COURSE_MATERIAL_WRITE_ROLES } from './academic-course-material-policy.roles';
import {
  CourseMaterialRemovedResponseDto,
  CourseMaterialResponseDto,
} from '../lms/dto/course-material-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * CourseMaterialsWriteController — create/delete course materials.
 * Separate from the read-only academic/materials controller; uploaded_by and
 * tenant_id are derived from the JWT.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('course-materials')
@UseGuards(SupabaseGuard, RolesGuard)
export class CourseMaterialsWriteController {
  constructor(private readonly service: CourseMaterialsService) {}

  @Post()
  @Roles(...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a course material record' })
  @ApiResponse({
    status: 201,
    description: 'Course material created',
    type: CourseMaterialResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'No role row authorizes this' })
  @ApiResponse({
    status: 404,
    description: 'Course, subject, class or file not found',
  })
  @ApiResponse({
    status: 409,
    description: 'FILE.NOT_READY (retry) or FILE.ALREADY_ATTACHED',
  })
  @ApiResponse({ status: 422, description: 'FILE.REJECTED' })
  create(@Body() dto: AcademicCreateCourseMaterialDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const uploadedBy = requireActorId(req.user?.sub);
    return this.service.create(dto, tenantId, uploadedBy);
  }

  @Delete(':id')
  @Roles(...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Course material deleted',
    type: CourseMaterialRemovedResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid course material id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Not the owner or no role row authorizes this',
  })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.remove(
      id,
      tenantId,
      requireActorId(req.user?.sub),
      req.userRoles,
    );
  }
}
