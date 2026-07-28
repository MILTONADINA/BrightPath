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
import { Roles, UserRole } from '../auth/roles.decorator';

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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Create a course material record' })
  @ApiResponse({ status: 201, description: 'Course material created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  create(@Body() dto: AcademicCreateCourseMaterialDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const uploadedBy = req.user?.sub ?? '';
    return this.service.create(dto, tenantId, uploadedBy);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course material deleted' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.service.remove(id, tenantId, req.user?.sub, req.userRoles);
  }
}
