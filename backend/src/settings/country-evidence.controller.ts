import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { CountryEvidenceService } from './country-evidence.service';
import { CountryProfilePublishGuard } from './country-profiles-publish.guard';
import { WRITE_LIMIT } from './country-profiles-route.helper';
import {
  CountryEvidenceDraftDto,
  CountryEvidencePageDto,
  CountryEvidenceQueryDto,
  CountryEvidenceRecordDto,
  CountryEvidenceVerifyDto,
} from './dto/country-evidence.dto';

const evidenceActor = (req: Request) => ({
  userId: requestGrantPrincipalId(req as never),
  sessionId:
    (req as Request & { user?: { sessionId?: string | null } }).user
      ?.sessionId ?? null,
});

/**
 * Feature 11 (b0101): the evidence a country profile cites, drafted by one
 * operator and verified by another. The platform publish duty only.
 */
@ApiTags('Country profiles')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/country-evidence-records')
@UseGuards(SupabaseGuard, RolesGuard, CountryProfilePublishGuard)
@SkipRoles()
export class CountryEvidenceController {
  constructor(private readonly evidence: CountryEvidenceService) {}

  @Get()
  @ApiOperation({ summary: 'List evidence records, newest first (max 100)' })
  @ApiOkResponse({ type: CountryEvidencePageDto })
  list(@Req() req: Request, @Query() query: CountryEvidenceQueryDto) {
    return this.evidence.list(evidenceActor(req).userId, query);
  }

  @Post()
  @Throttle(WRITE_LIMIT)
  @HttpCode(201)
  @ApiOperation({ summary: 'Draft an evidence record' })
  @ApiCreatedResponse({ type: CountryEvidenceRecordDto })
  draft(@Req() req: Request, @Body() dto: CountryEvidenceDraftDto) {
    return this.evidence.draft(evidenceActor(req), dto);
  }

  @Post(':id/verification')
  @Throttle(WRITE_LIMIT)
  @HttpCode(200)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Verify an evidence record another person drafted' })
  @ApiOkResponse({ type: CountryEvidenceRecordDto })
  verify(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CountryEvidenceVerifyDto,
  ) {
    return this.evidence.verify(evidenceActor(req), id, dto);
  }
}
