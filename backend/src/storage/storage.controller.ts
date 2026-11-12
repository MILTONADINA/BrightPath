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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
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
import { StorageFilesService, UploadedFileLike } from './storage-files.service';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';
import { UploadBodyDto, DownloadQueryDto } from './dto/storage-files.dto';
import { MULTER_UPLOAD_LIMITS } from '../common/multer-limits';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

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

  @Post('upload')
  @Roles(...SIGN_ROLES)
  @UseInterceptors(FileInterceptor('file', MULTER_UPLOAD_LIMITS))
  @ApiConsumes('multipart/form-data')
  @ApiExtraModels(UploadBodyDto)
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
  @ApiOperation({ summary: 'Upload a file to a tenant-scoped bucket/path' })
  @ApiResponse({ status: 201, description: 'File uploaded' })
  @ApiResponse({ status: 400, description: 'Unsupported bucket / no file' })
  @ApiResponse({
    status: 415,
    description: 'SECURITY.CONTENT_TYPE.UNSUPPORTED: executable, empty or unrecognised content; nothing stored',
  })
  upload(
    @Body() dto: UploadBodyDto,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.files.upload(req.user.sub, dto.bucket, dto.path, file);
  }

  @Get('download')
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
