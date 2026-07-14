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
  ApiBearerAuth,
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
@Controller('documents')
@UseGuards(SupabaseGuard, RolesGuard)
export class DocumentsUploadController {
  constructor(private readonly service: DocumentsUploadService) {}

  @Post('upload-file')
  @HttpCode(HttpStatus.OK)
  @Roles(...WRITE_ROLES)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a file to storage and return its URL' })
  uploadFile(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.uploadFile(req.user?.sub ?? '', file);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...WRITE_ROLES)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Create a document (multipart upload + metadata)' })
  create(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body() dto: CreateDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(req.user?.sub ?? '', dto, file);
  }
}
