import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  QualificationChoicePageDto,
  QualificationFactDto,
  QualificationFactListQueryDto,
  QualificationFactPageDto,
  QualificationFactViewDto,
  QualificationFamilyParamsDto,
  QualificationPageQueryDto,
  QualificationSubjectQueryDto,
} from './dto/university-qualification.dto';
import { QualificationFactsService } from './qualifications/qualification-facts.service';
import { QualificationLookupsService } from './qualifications/qualification-lookups.service';
import { qualificationActor } from './university-qualification-actor.helper';

/** J150, J151, J155, J156 records and what the screens pick from. */
@ApiTags('University qualification records')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/qualifications')
@UseGuards(SupabaseGuard)
export class UniversityQualificationFactsController {
  constructor(
    private readonly facts: QualificationFactsService,
    private readonly lookups: QualificationLookupsService,
  ) {}

  @Get('programmes')
  @ApiOperation({ summary: 'List the academic programmes' })
  @ApiOkResponse({ type: QualificationChoicePageDto })
  @ProjectResponseOnto(QualificationChoicePageDto)
  programmes(
    @Query() query: QualificationPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lookups.programmes(
      qualificationActor(req),
      query.limit ?? 50,
      query.cursor,
    );
  }

  @Get(':family/subjects')
  @ApiOperation({ summary: 'List the people a record can name' })
  @ApiOkResponse({ type: QualificationChoicePageDto })
  @ProjectResponseOnto(QualificationChoicePageDto)
  subjects(
    @Param() { family }: QualificationFamilyParamsDto,
    @Query() query: QualificationSubjectQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lookups.subjects(
      qualificationActor(req),
      family,
      query.limit ?? 50,
      query.cursor,
      query.programme_id,
      query.subject_id,
    );
  }

  @Post(':family/facts')
  @SkipIdempotency() // intent_id answers a repeat, after the live nomination
  @UseGuards(RecentReauthGuard)
  @HttpCode(200)
  @ApiOperation({ summary: 'Accept, reject or revoke one record' })
  @ApiOkResponse({ type: QualificationFactViewDto })
  @ProjectResponseOnto(QualificationFactViewDto)
  record(
    @Param() { family }: QualificationFamilyParamsDto,
    @Body() dto: QualificationFactDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.facts.record(qualificationActor(req), family, dto);
  }

  @Get(':family/facts')
  @ApiOperation({ summary: 'List the records of one programme, newest first' })
  @ApiOkResponse({ type: QualificationFactPageDto })
  @ProjectResponseOnto(QualificationFactPageDto)
  async list(
    @Param() { family }: QualificationFamilyParamsDto,
    @Query() query: QualificationFactListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { rows, next_cursor } = await this.facts.list(
      qualificationActor(req),
      family,
      query.programme_id,
      query.subject_id,
      query.limit ?? 50,
      query.cursor,
    );
    return { pagination: 'LIVE_KEYSET' as const, data: rows, next_cursor };
  }
}
