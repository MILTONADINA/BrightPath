import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  ProviderCustodyAdmissionGuard,
  ProviderCustodyOperationTag,
} from '../integrations/provider-custody-admission.guard';
import {
  ProviderCustodyIdempotencyHeader,
  requireProviderCustodyIdempotencyKey,
} from '../integrations/provider-custody-idempotency.helper';
import { FileLifecycleService } from './file-lifecycle.service';
import {
  FileLifecycleAttachDto,
  FileLifecycleTransitionResponseDto,
  FileLifecycleAttachResponseDto,
} from './dto/file-lifecycle.dto';

/**
 * Quarantine-first lifecycle transitions (feature 73 FR-008/FR-009). Each
 * transition is separately authorized; every route is disabled in all
 * profiles (`files.quarantine_lifecycle`, OWNER-FILE-001 scanner open).
 */
@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'FILE.NOT_FOUND or RELEASE.OPERATION.DISABLED',
})
@Controller('files')
@UseGuards(SupabaseGuard, RolesGuard, ProviderCustodyAdmissionGuard)
@ProviderCustodyOperationTag('files.quarantine_lifecycle')
export class FileLifecycleController {
  constructor(private readonly lifecycle: FileLifecycleService) {}

  @Post(':id/promote')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Scan a quarantined file and promote it to USABLE or REJECTED',
  })
  @ProviderCustodyIdempotencyHeader()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: FileLifecycleTransitionResponseDto })
  @ApiResponse({ status: 409, description: 'FILE.LIFECYCLE.NOT_USABLE' })
  promote(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<FileLifecycleTransitionResponseDto> {
    requireProviderCustodyIdempotencyKey(idempotencyKey);
    return this.lifecycle.promote(
      requestTenantId(req),
      id,
      requestActorId(req),
    );
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Reject a quarantined file' })
  @ProviderCustodyIdempotencyHeader()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: FileLifecycleTransitionResponseDto })
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthenticatedRequest,
  ): Promise<FileLifecycleTransitionResponseDto> {
    requireProviderCustodyIdempotencyKey(idempotencyKey);
    return this.lifecycle.reject(requestTenantId(req), id, requestActorId(req));
  }

  @Post(':id/attach')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Attach a USABLE file to an entity' })
  @ProviderCustodyIdempotencyHeader()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: FileLifecycleAttachResponseDto })
  attach(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: FileLifecycleAttachDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<FileLifecycleAttachResponseDto> {
    requireProviderCustodyIdempotencyKey(idempotencyKey);
    return this.lifecycle.attach(
      requestTenantId(req),
      id,
      dto.entity_type,
      dto.entity_id,
    );
  }
}
