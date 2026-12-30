import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CourseMaterialsService } from './course-materials.service';
import { AcademicCreateCourseMaterialDto } from './dto/course-material.dto';
import { AcademicCourseMaterialUploadDto } from './dto/course-material-upload.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from '../lms/lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ACADEMIC_COURSE_MATERIAL_WRITE_ROLES } from './academic-course-material-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import { MultipartUploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import type { MaterialUploadFile } from '../lms/lms-material-upload.helper';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';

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
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
@ApiExtraModels(
  AcademicCreateCourseMaterialDto,
  AcademicCourseMaterialUploadDto,
)
export class CourseMaterialsWriteController {
  constructor(private readonly service: CourseMaterialsService) {}

  @Post()
  @LegacyFilePath()
  @Roles(...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES)
  @UseGuards(MultipartUploadAdmissionGuard)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({ summary: 'Create a course material record' })
  @ApiBody({
    schema: { $ref: getSchemaPath(AcademicCourseMaterialUploadDto) },
  })
  @ApiResponse({ status: 201, description: 'Course material created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 415,
    description:
      'SECURITY.CONTENT_TYPE.UNSUPPORTED: executable, empty or unrecognised content; nothing stored',
  })
  create(
    @Body() dto: AcademicCreateCourseMaterialDto,
    @Req() req: Request,
    @UploadedFile() file: MaterialUploadFile | undefined,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const uploadedBy = requireActorId(req.user?.sub);
    return this.service.create(dto, tenantId, uploadedBy, file);
  }

  @Delete(':id')
  @Roles(...ACADEMIC_COURSE_MATERIAL_WRITE_ROLES)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course material deleted' })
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
