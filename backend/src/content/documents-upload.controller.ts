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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  getSchemaPath,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import {
  DocumentsUploadService,
  type UploadedFileLike,
} from './documents-upload.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import {
  DocumentDownloadResponseDto,
  DocumentResponseDto,
} from './dto/document-response.dto';
import { requireActorId } from '../common/require-actor-id';
import { UploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;

/**
 * DocumentsUploadController — multipart write endpoints for the
 * Document-Manager feature. Tenant is resolved from the JWT, never the client.
 */
@ApiTags('Documents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('documents')
@UseGuards(SupabaseGuard, RolesGuard)
export class DocumentsUploadController {
  constructor(private readonly service: DocumentsUploadService) {}

  @Post('upload-file')
  @UseGuards(UploadAdmissionGuard)
  @LegacyFilePath()
  @HttpCode(HttpStatus.OK)
  @Roles(...WRITE_ROLES)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(CreateDocumentDto)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload a file to storage and return its URL' })
  @ApiOkResponse({ type: DocumentDownloadResponseDto })
  uploadFile(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.uploadFile(requireActorId(req.user?.sub), file);
  }

  @Post()
  @LegacyFilePath()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...WRITE_ROLES)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      allOf: [
        { $ref: getSchemaPath(CreateDocumentDto) },
        {
          type: 'object',
          required: ['file'],
          properties: { file: { type: 'string', format: 'binary' } },
        },
      ],
    },
  })
  @ApiOperation({ summary: 'Create a document (multipart upload + metadata)' })
  @ApiCreatedResponse({ type: DocumentResponseDto })
  create(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body() dto: CreateDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(requireActorId(req.user?.sub), dto, file);
  }
}
