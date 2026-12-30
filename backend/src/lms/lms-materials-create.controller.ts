import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import {
  LmsMaterialsCreateService,
  type UploadedFileLike,
} from './lms-materials-create.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import { UploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { LmsFilesDisabled } from './lms-files-off.guard';
import {
  LMS_MATERIAL_CREATE_THROTTLE,
  LMS_RATE_LIMITED_DESCRIPTION,
} from './lms-rate-limits';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';

/**
 * LmsMaterialsCreateController — create course-material metadata rows (rate
 * limited per principal) and the multipart upload route, which is OFF in
 * release 1 (LmsFilesOffGuard denies before multipart parsing). Split from the other materials
 * controllers to stay within the 150-line ceiling. Tenant/organization always
 * come from the JWT, never the client.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsMaterialsCreateController {
  constructor(private readonly service: LmsMaterialsCreateService) {}

  @Post('materials')
  @LegacyFilePath()
  @HttpCode(HttpStatus.CREATED)
  @Throttle(LMS_MATERIAL_CREATE_THROTTLE)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Create a course-material metadata record' })
  @ApiResponse({ status: 201, description: 'Course material created' })
  @ApiResponse({ status: 429, description: LMS_RATE_LIMITED_DESCRIPTION })
  create(@Body() dto: CreateCourseMaterialDto, @Req() req: RoleScopedRequest) {
    return this.service.create(req.user.sub, dto, req.authorizedRoleRows ?? []);
  }

  @Post('materials/upload')
  @LmsFilesDisabled()
  @UseGuards(UploadAdmissionGuard)
  @LegacyFilePath()
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Material file upload (disabled: files off)' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED: material files are off in release 1; no success body',
  })
  uploadFile(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<never> {
    return this.service.uploadFile(req.user.sub, file);
  }
}
