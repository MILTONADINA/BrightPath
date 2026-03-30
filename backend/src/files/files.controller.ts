import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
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
import { FilesService } from './files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  RequestUploadUrlDto,
  UploadUrlResponseDto,
  ConfirmUploadDto,
  FileResponseDto,
} from './dto';

@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@Controller('files')
@UseGuards(SupabaseGuard, RolesGuard)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  // ──────────────────────────────────────────────
  // POST /api/v1/files/upload-url
  // ──────────────────────────────────────────────

  @ApiOperation({ summary: 'Get signed upload URL for file' })
  @ApiResponse({ status: 201, description: 'Get signed upload URL for file' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('upload-url')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.BURSAR,
    UserRole.LIBRARIAN,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.HOD,
    UserRole.LECTURER,
  )
  @ApiOperation({
    summary: 'Request a presigned upload URL',
    description:
      'Validates file constraints (size, MIME type) for the given category and returns a presigned URL the client should PUT the file to.',
  })
  @ApiResponse({
    status: 200,
    description: 'Presigned upload URL generated successfully',
    type: UploadUrlResponseDto,
  })
  @ApiResponse({ status: 400, description: 'File size or type not allowed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 500, description: 'Storage service error' })
  async requestUploadUrl(
    @Body() dto: RequestUploadUrlDto,
    @Req() req: Request,
  ): Promise<UploadUrlResponseDto> {
    const tenantId = req.user?.tenant_id ?? '';
    return this.filesService.requestUploadUrl(dto, tenantId);
  }

  // ──────────────────────────────────────────────
  // POST /api/v1/files/confirm
  // ──────────────────────────────────────────────

  @Post('confirm')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.BURSAR,
    UserRole.LIBRARIAN,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.HOD,
    UserRole.LECTURER,
  )
  @ApiOperation({
    summary: 'Confirm a completed file upload',
    description:
      'After the client has uploaded the file to the presigned URL, call this endpoint to verify the file exists in storage and register its metadata.',
  })
  @ApiResponse({
    status: 201,
    description: 'File upload confirmed and metadata stored',
    type: FileResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'Path does not belong to tenant' })
  @ApiResponse({
    status: 404,
    description: 'File not found in storage — upload may not have completed',
  })
  async confirmUpload(
    @Body() dto: ConfirmUploadDto,
    @Req() req: Request,
  ): Promise<FileResponseDto> {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';

    // Extract filename and mime info from the path/category
    // In a full implementation the client would send these; we derive from path
    const pathParts = dto.path.split('/');
    const filenameFromPath = pathParts[pathParts.length - 1] ?? 'unknown';

    return this.filesService.confirmUpload(
      dto,
      tenantId,
      userId,
      filenameFromPath,
      'application/octet-stream', // MIME type stored at upload-url time in production
      0, // File size stored at upload-url time in production
    );
  }

  // ──────────────────────────────────────────────
  // GET /api/v1/files/:id
  // ──────────────────────────────────────────────

  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.BURSAR,
    UserRole.LIBRARIAN,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.HOD,
    UserRole.LECTURER,
  )
  @ApiOperation({
    summary: 'Get file metadata by ID',
    description:
      'Returns metadata for a file record. The file must belong to the requesting tenant.',
  })
  @ApiParam({ name: 'id', description: 'File UUID', type: String })
  @ApiResponse({
    status: 200,
    description: 'File metadata returned',
    type: FileResponseDto,
  })
  @ApiResponse({ status: 404, description: 'File not found' })
  async getFile(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<FileResponseDto> {
    const tenantId = req.user?.tenant_id ?? '';
    return this.filesService.getFile(id, tenantId);
  }

  // ──────────────────────────────────────────────
  // DELETE /api/v1/files/:id
  // ──────────────────────────────────────────────

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
  )
  @ApiOperation({
    summary: 'Soft-delete a file',
    description:
      'Marks a file as deleted. The file is not immediately removed from storage — a background job handles garbage collection after a retention period.',
  })
  @ApiParam({ name: 'id', description: 'File UUID', type: String })
  @ApiResponse({ status: 204, description: 'File soft-deleted successfully' })
  @ApiResponse({ status: 404, description: 'File not found' })
  async deleteFile(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ): Promise<void> {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    await this.filesService.deleteFile(id, tenantId, userId);
  }
}
