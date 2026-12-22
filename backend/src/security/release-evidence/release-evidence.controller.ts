import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requireIdempotencyKey } from '../../auth/security-keys-supply-chain.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  RecordReleaseEvidenceDto,
  ReleaseEvidenceRecordDto,
} from './record-release-evidence.dto';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';

/**
 * Feature 80 FR-023: record or correct release evidence (relative to /api/v1).
 * The producer authority inside the service decides who may; the route is in
 * no release catalogue, so a release runtime refuses it (FR-026).
 */
@ApiTags('Security Keys and Supply Chain')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard)
export class ReleaseEvidenceController {
  constructor(private readonly records: ReleaseEvidenceRecordService) {}

  @Post('release-evidence')
  @HttpCode(201)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Append a release evidence record or a correction of one',
  })
  @ProjectedResponse(ReleaseEvidenceRecordDto, { created: true })
  @ApiForbiddenResponse({
    description: 'SECURITY.CAPABILITY.DENIED or RELEASE.PROVENANCE.BROKEN',
  })
  @ApiNotFoundResponse({
    description: 'RELEASE.MANIFEST.NOT_FOUND or SECURITY.RECORD.NOT_FOUND',
  })
  @ApiConflictResponse({
    description:
      'RELEASE.STATE.CONFLICT or IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
  })
  record(
    @Request() req: AuthenticatedRequest,
    @Body() dto: RecordReleaseEvidenceDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<ReleaseEvidenceRecordDto> {
    requireIdempotencyKey(key);
    return this.records.record(req, dto);
  }
}
