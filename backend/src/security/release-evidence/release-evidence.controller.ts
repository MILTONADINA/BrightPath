import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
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
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import {
  PublishedReleasePageDto,
  ReleaseEvidencePageQueryDto,
  ReleaseEvidenceRecordPageDto,
  ReleaseEvidenceRecordsQueryDto,
} from './release-evidence-list.dto';
import { ReleaseEvidenceListService } from './release-evidence-list.service';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';

/** Each read of a duty holder; the recording screen asks both lists. */
const LIST_THROTTLE = { long: { limit: 30, ttl: 60_000 } };

/**
 * Feature 80 FR-023: record, correct and list release evidence (relative to
 * /api/v1). The duty inside the services decides who may; every route is
 * catalogued disabled, so a release runtime refuses it (FR-026).
 */
@ApiTags('Security Keys and Supply Chain')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard)
export class ReleaseEvidenceController {
  constructor(
    private readonly records: ReleaseEvidenceRecordService,
    private readonly lists: ReleaseEvidenceListService,
  ) {}

  @Post('release-evidence')
  @HttpCode(201)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  // The stored answer would skip the live duty read; intent_id is the replay.
  @SkipIdempotency()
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

  @Get('release-evidence/records')
  @Throttle(LIST_THROTTLE)
  @ApiOperation({ summary: 'Release evidence records, newest first, in pages' })
  @ProjectedResponse(ReleaseEvidenceRecordPageDto)
  listRecords(
    @Request() req: AuthenticatedRequest,
    @Query() query: ReleaseEvidenceRecordsQueryDto,
  ): Promise<ReleaseEvidenceRecordPageDto> {
    return this.lists.records(req, query);
  }

  @Get('release-evidence/releases')
  @Throttle(LIST_THROTTLE)
  @ApiOperation({
    summary: 'Admitted release manifests a record can name, in pages',
  })
  @ProjectedResponse(PublishedReleasePageDto)
  listReleases(
    @Request() req: AuthenticatedRequest,
    @Query() query: ReleaseEvidencePageQueryDto,
  ): Promise<PublishedReleasePageDto> {
    return this.lists.releases(req, query);
  }
}
