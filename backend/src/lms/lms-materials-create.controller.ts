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
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';

/**
 * LmsMaterialsCreateController — create course-material metadata rows and the
 * raw multipart file-upload endpoint. Split from the other materials
 * controllers to stay within the 150-line ceiling. Tenant/organization always
 * come from the JWT, never the client.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMaterialsCreateController {
  constructor(private readonly service: LmsMaterialsCreateService) {}

  @Post('materials')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Create a course-material metadata record' })
  @ApiResponse({ status: 201, description: 'Course material created' })
  create(@Body() dto: CreateCourseMaterialDto, @Req() req: RoleScopedRequest) {
    return this.service.create(req.user.sub, dto, req.authorizedRoleRows ?? []);
  }

  @Post('materials/upload')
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
  @ApiOperation({ summary: 'Upload a material file and return its URL' })
  @ApiResponse({ status: 200, description: 'File stored; URL returned' })
  @ApiResponse({
    status: 415,
    description: 'SECURITY.CONTENT_TYPE.UNSUPPORTED: executable, empty or unrecognised content; nothing stored',
  })
  uploadFile(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.uploadFile(req.user.sub, file);
  }
}
