import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ContentDocumentsService } from './content-documents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireActorId } from '../common/require-actor-id';

/**
 * ContentDocumentsController — document-management write operations.
 * Tenant is resolved from the JWT, never from the request.
 */
@ApiTags('Documents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('documents')
@UseGuards(SupabaseGuard, RolesGuard)
export class ContentDocumentsController {
  constructor(private readonly documentsService: ContentDocumentsService) {}

  /**
   * DELETE /api/v1/documents/:id
   * Soft-deletes a tenant-scoped document record.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Soft-delete a document' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Document deleted' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.documentsService.remove(
      id,
      requireActorId(req.user?.sub),
      req.userRoles,
    );
  }
}
