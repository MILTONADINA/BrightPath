import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { DocumentsUploadService } from './documents-upload.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { DocumentResponseDto } from './dto/document-response.dto';

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;

/**
 * DocumentsUploadController — Document-Manager create (INV-STORAGE-006).
 * The body names the caller's confirmed upload by opaque `file_id`; the
 * former multipart POST /documents body and POST /documents/upload-file
 * (which wrote bytes and returned a URL) are retired. Tenant is resolved
 * from the JWT, never the client.
 */
@ApiTags('Documents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('documents')
@UseGuards(SupabaseGuard, RolesGuard)
export class DocumentsUploadController {
  constructor(private readonly service: DocumentsUploadService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Create a document from an uploaded file' })
  @ApiCreatedResponse({ type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Caller identity incomplete' })
  @ApiResponse({ status: 404, description: 'FILE.NOT_FOUND' })
  @ApiResponse({
    status: 409,
    description: 'FILE.NOT_READY (retry) or FILE.ALREADY_ATTACHED',
  })
  @ApiResponse({ status: 422, description: 'FILE.REJECTED' })
  create(@Body() dto: CreateDocumentDto, @Req() req: AuthenticatedRequest) {
    return this.service.create(
      requireActorId(req.user?.sub),
      requireTenantId(req.user?.tenant_id),
      dto,
    );
  }
}
