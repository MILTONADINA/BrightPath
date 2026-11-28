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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  FileIssuanceAttachDto,
  FileIssuanceConfirmDto,
  FileIssuanceReservationResponseDto,
  FileIssuanceReserveDto,
  FileIssuanceSchoolScopeDto,
} from './dto/api-file-issuance.dto';
import { FileIssuanceOperation } from './file-issuance-admission.guard';
import { FileReservationService } from './file-reservation.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FilePromotionService } from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import type { FileLifecycleView } from './file-lifecycle-view.helper';
import {
  DurableConfirmRefusals,
  DurableReserveRefusals,
  QuarantineLifecycleRefusals,
} from './api-file-issuance-route-merge.helper';
import * as routes from './api-file-issuance-routes.helper';
import * as docs from './api-file-issuance.swagger';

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
  @ApiOperation(docs.RESERVE_OP)
  @ApiOkResponse(docs.RESERVATION_OK)
  @HttpCode(HttpStatus.OK)
  async reserve(
    @Body() dto: FileIssuanceReserveDto,
    @Req() req: Request,
  ): Promise<FileIssuanceReservationResponseDto> {
    return routes.reserveFile(this.prisma, this.reservations, dto, req);
  }

  @Post('reservations/:id/confirm')
  @FileIssuanceOperation('file.confirm')
  @DurableConfirmRefusals()
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation(docs.CONFIRM_OP)
  @ApiOkResponse(docs.LIFECYCLE_OK)
  @HttpCode(HttpStatus.OK)
  async confirm(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceConfirmDto,
    @Req() req: Request,
  ): Promise<FileLifecycleView> {
    return routes.confirmFile(this.prisma, this.confirmation, id, dto, req);
  }

  @Post(':id/promote')
  @FileIssuanceOperation('file.promote')
  @QuarantineLifecycleRefusals()
  @ApiOperation(docs.PROMOTE_OP)
  @ApiOkResponse(docs.LIFECYCLE_OK)
  @HttpCode(HttpStatus.OK)
  async promote(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ): Promise<FileLifecycleView> {
    return routes.promoteFile(this.prisma, this.promotion, id, dto, req, key);
  }

  @Post(':id/scan')
  @FileIssuanceOperation('file.scan')
  @ApiOperation(docs.SCAN_OP)
  @ApiOkResponse(docs.LIFECYCLE_OK)
  @HttpCode(HttpStatus.OK)
  async scan(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
  ): Promise<FileLifecycleView> {
    return routes.scanFile(this.prisma, this.scanAttach, id, dto, req);
  }

  @Post(':id/attach')
  @FileIssuanceOperation('file.attach')
  @QuarantineLifecycleRefusals()
  @ApiOperation(docs.ATTACH_OP)
  @ApiOkResponse(docs.LIFECYCLE_OK)
  @HttpCode(HttpStatus.OK)
  async attach(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceAttachDto,
    @Req() req: Request,
    @Headers('idempotency-key') key?: string,
  ): Promise<FileLifecycleView> {
    return routes.attachFile(this.prisma, this.scanAttach, id, dto, req, key);
  }
}
