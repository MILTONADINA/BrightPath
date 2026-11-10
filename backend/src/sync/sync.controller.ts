import { Controller, Post, UseGuards, HttpCode } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Generic table envelopes are refused (FR-008, FR-019). POST /sync/:table used
 * to accept an arbitrary table name and write it; that path is closed. Every
 * request to it is refused before any body is read or any row is written.
 * Offline writes go through POST /sync/operations (SyncOperationController).
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class SyncController {
  @Post(':table')
  @HttpCode(400)
  @ApiOperation({
    summary: 'Refused: generic table envelopes are not accepted',
    deprecated: true,
  })
  @ApiResponse({
    status: 400,
    description:
      'SYNC.ENVELOPE.REFUSED — submit a generated operation to POST /sync/operations',
  })
  @ApiParam({
    name: 'table',
    type: 'string',
    description: 'Requested table name; refused without being read',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  refuseTableEnvelope(): never {
    throw new DomainException(
      ErrorCode.SYNC_ENVELOPE_REFUSED,
      'Generic table envelopes are refused; submit a generated operation to POST /sync/operations',
    );
  }
}
