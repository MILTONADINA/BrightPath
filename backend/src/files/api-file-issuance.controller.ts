import { Body, Controller, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  FileIssuanceAttachDto,
  FileIssuanceConfirmDto,
  FileIssuanceLifecycleResponseDto,
  FileIssuanceReservationResponseDto,
  FileIssuanceReserveDto,
  FileIssuanceSchoolScopeDto,
} from './dto/api-file-issuance.dto';
import { FileIssuanceOperation } from './file-issuance-admission.guard';
import { resolveFileLifecycleScope } from './api-file-issuance.helper';
import { FileReservationService } from './file-reservation.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FilePromotionService } from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import type { FileLifecycleView } from './file-lifecycle-view.helper';
import { requireProviderCustodyIdempotencyKey } from '../integrations/provider-custody-idempotency.helper';
import {
  DurableConfirmRefusals,
  DurableReserveRefusals,
  QuarantineLifecycleRefusals,
} from './api-file-issuance-route-merge.helper';

/**
 * Private file lifecycle (FR-003): reserve -> transfer -> confirm into
 * quarantine -> promote -> scan -> attach. Each step is a separate capability
 * and a separate catalogue operation; none is admitted in release 1, so every
 * route answers RELEASE.OPERATION.DISABLED until a profile admits it.
 */
@ApiTags('Files lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('files')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class ApiFileIssuanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservations: FileReservationService,
    private readonly confirmation: FileQuarantineConfirmService,
    private readonly promotion: FilePromotionService,
    private readonly scanAttach: FileScanAttachService,
  ) {}

  @Post('reservations')
  @FileIssuanceOperation('file.reserve')
  @DurableReserveRefusals()
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Reserve an upload (opaque server-chosen address)' })
  @ApiOkResponse({ type: FileIssuanceReservationResponseDto })
  @HttpCode(HttpStatus.OK)
  async reserve(@Body() dto: FileIssuanceReserveDto, @Req() req: Request): Promise<FileIssuanceReservationResponseDto> {
    const scope = await resolveFileLifecycleScope(this.prisma, req, dto.organization_id);
    return this.reservations.reserve(scope, {
      category: dto.category,
      fileName: dto.file_name,
      mimeType: dto.mime_type,
      sizeBytes: dto.size_bytes,
      intentId: dto.intent_id,
    });
  }

  @Post('reservations/:id/confirm')
  @FileIssuanceOperation('file.confirm')
  @DurableConfirmRefusals()
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Confirm the exact transferred object into QUARANTINED' })
  @ApiOkResponse({ type: FileIssuanceLifecycleResponseDto })
  @HttpCode(HttpStatus.OK)
  async confirm(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceConfirmDto,
    @Req() req: Request,
  ): Promise<FileLifecycleView> {
    const scope = await resolveFileLifecycleScope(this.prisma, req, dto.organization_id);
    return this.confirmation.confirmIntoQuarantine(scope, id);
  }

  @Post(':id/promote')
  @FileIssuanceOperation('file.promote')
  @QuarantineLifecycleRefusals()
  @ApiOperation({ summary: 'Promote the verified version to the immutable destination' })
  @ApiOkResponse({ type: FileIssuanceLifecycleResponseDto })
  @HttpCode(HttpStatus.OK)
  async promote(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ): Promise<FileLifecycleView> {
    requireProviderCustodyIdempotencyKey(key);
    const scope = await resolveFileLifecycleScope(this.prisma, req, dto.organization_id);
    return this.promotion.promote(scope, id);
  }

  @Post(':id/scan')
  @FileIssuanceOperation('file.scan')
  @ApiOperation({ summary: 'Scan the promoted exact version' })
  @ApiOkResponse({ type: FileIssuanceLifecycleResponseDto })
  @HttpCode(HttpStatus.OK)
  async scan(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
  ): Promise<FileLifecycleView> {
    const scope = await resolveFileLifecycleScope(this.prisma, req, dto.organization_id);
    return this.scanAttach.scan(scope, id);
  }

  @Post(':id/attach')
  @FileIssuanceOperation('file.attach')
  @QuarantineLifecycleRefusals()
  @ApiOperation({ summary: 'Attach the exact USABLE object to one record' })
  @ApiOkResponse({ type: FileIssuanceLifecycleResponseDto })
  @HttpCode(HttpStatus.OK)
  async attach(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceAttachDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ): Promise<FileLifecycleView> {
    requireProviderCustodyIdempotencyKey(key);
    const scope = await resolveFileLifecycleScope(this.prisma, req, dto.organization_id);
    return this.scanAttach.attach(scope, id, { entityType: dto.entity_type, entityId: dto.entity_id });
  }
}
