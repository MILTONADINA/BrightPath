import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';
import { UploadBodyDto, DownloadQueryDto } from './dto/storage-files.dto';
import { NativeSessionCustodyStorageTransferErrorDto } from './dto/storage-transfer.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';

const SIGN_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.TEACHER,
] as const;

/** Signed download URLs for tenant-entitled storage objects. */
@ApiTags('Storage')
@ApiBearerAuth('supabase-jwt')
@Controller('storage')
@UseGuards(SupabaseGuard, RolesGuard)
export class StorageController {
  constructor(
    private readonly service: StorageService,
    private readonly files: StorageFilesService,
  ) {}

  /**
   * Feature 26 FR-012: DISABLED (deny by default). The client chose the path
   * segment and received a public URL, so this route can never satisfy
   * server-selected transfer. It refuses before any multipart parsing, byte
   * read or provider call. The request schema stays documented so the
   * contract change is explicit; uploads use the server-issued reservation.
   */
  @Post('upload')
  @LegacyFilePath()
  @Roles(...SIGN_ROLES)
  @UseGuards(UploadAdmissionGuard)
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(UploadBodyDto, NativeSessionCustodyStorageTransferErrorDto)
  @ApiBody({
    schema: {
      allOf: [
        { $ref: getSchemaPath(UploadBodyDto) },
        {
          type: 'object',
          required: ['file'],
          properties: { file: { type: 'string', format: 'binary' } },
        },
      ],
    },
  })
  @ApiOperation({
    summary: 'Disabled: legacy client-path upload (use an upload reservation)',
    deprecated: true,
  })
  @ApiResponse({
    status: 403,
    description: 'STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED — always refused',
    type: NativeSessionCustodyStorageTransferErrorDto,
  })
  upload(): never {
    return this.files.upload();
  }

  @Get('download')
  @LegacyFilePath()
  @Roles(...SIGN_ROLES)
  @Header('Cache-Control', 'private, no-store')
  // SECURITY: never let a (user-controlled) stored object render inline on our
  // origin — nosniff blocks MIME sniffing and the attachment disposition (below)
  // forces a download, together closing the stored-XSS vector.
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Download a tenant-owned storage object' })
  @ApiResponse({ status: 200, description: 'File stream' })
  @ApiResponse({ status: 404, description: 'Resource not found' })
  async download(
    @Query() dto: DownloadQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<StreamableFile> {
    const { buffer, contentType } = await this.files.download(
      req.user.sub,
      dto.bucket,
      dto.path,
    );
    return new StreamableFile(buffer, {
      type: contentType,
      disposition: 'attachment',
    });
  }

  @Post('signed-url')
  @LegacyFilePath()
  @HttpCode(HttpStatus.OK)
  @Roles(...SIGN_ROLES)
  @ApiOperation({
    summary: 'Mint a short-lived signed download URL for a tenant object',
  })
  @ApiResponse({ status: 200, description: 'Signed URL generated' })
  @ApiResponse({ status: 400, description: 'Unsupported storage bucket' })
  @ApiResponse({ status: 404, description: 'Resource not found for path' })
  @ApiResponse({ status: 503, description: 'Storage could not sign the URL' })
  createSignedUrl(
    @Body() dto: CreateSignedUrlDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ signedUrl: string }> {
    return this.service.createSignedUrl(req.user.sub, dto);
  }
}
