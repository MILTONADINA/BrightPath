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
  ApiConsumes,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';
import { UploadBodyDto, DownloadQueryDto } from './dto/storage-files.dto';
import { NativeSessionCustodyStorageTransferErrorDto } from './dto/storage-transfer.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UploadAdmissionGuard } from '../common/guards/upload-admission.guard';
import { LegacyFilePath } from '../common/decorators/legacy-file-path.decorator';
import {
  storageCallerFromRequest,
  type StorageScopedRequest,
} from './storage-object-scope.helper';

const SIGN_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.TEACHER,
] as const;

/** Reservation-scoped storage proxy + signed download URLs (INV-AUTHZ-055). */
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
   * read or provider call, so it publishes no request body (INV-SEC-008: a
   * published body must be one the handler validates); the deprecation and
   * the 403 make the contract change explicit. Uploads use the server-issued
   * reservation.
   */
  @Post('upload')
  @LegacyFilePath()
  @Roles(...SIGN_ROLES)
  @UseGuards(UploadAdmissionGuard)
  @ApiConsumes('multipart/form-data')
  // The legacy metadata schema stays a published component so removing the
  // unread body does not also remove a type generated clients may hold.
  @ApiExtraModels(UploadBodyDto, NativeSessionCustodyStorageTransferErrorDto)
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
  @ApiOperation({
    summary: 'Download a scoped reservation or shared-resource object',
  })
  @ApiResponse({ status: 200, description: 'File stream' })
  @ApiResponse({ status: 403, description: 'Caller holds no school scope' })
  @ApiResponse({ status: 404, description: 'Resource not found' })
  async download(
    @Query() dto: DownloadQueryDto,
    @Req() req: StorageScopedRequest,
  ): Promise<StreamableFile> {
    const { buffer, contentType } = await this.files.download(
      storageCallerFromRequest(req),
      dto,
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
    summary: 'Mint a scoped object download URL (including view requests)',
  })
  @ApiResponse({ status: 200, description: 'Signed URL generated' })
  @ApiResponse({
    status: 400,
    description: 'Invalid storage reference, or a bucket/path field was sent',
  })
  @ApiResponse({ status: 403, description: 'Caller holds no school scope' })
  @ApiResponse({ status: 404, description: 'Resource not found' })
  @ApiResponse({ status: 503, description: 'Storage could not sign the URL' })
  createSignedUrl(
    @Body() dto: CreateSignedUrlDto,
    @Req() req: StorageScopedRequest,
  ): Promise<{ signedUrl: string }> {
    return this.service.createSignedUrl(storageCallerFromRequest(req), dto);
  }
}
