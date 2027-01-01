import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { EffectCardinality } from '../activities/activities-operations';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GovernedFamily,
  GovernedStandingGuard,
  type GovernedRequest,
} from './governed-standing.guard';
import { GovernedRecordsService } from './governed-records.service';
import {
  RecordQueryDto,
  GovernedRecordPageDto,
  GovernedResultDto,
  GovernedRecordDecisionDto,
} from './dto/governed-record.dto';
import { DraftJobRetentionDto } from './dto/governed-job-retention.dto';

@ApiTags('Governed records')
@ApiBearerAuth('supabase-jwt')
@Controller('governed/job-retention')
@EffectCardinality('ZERO_OR_ONE')
@GovernedFamily('job-retention')
@UseGuards(SupabaseGuard, GovernedStandingGuard)
export class JobRetentionController {
  constructor(private readonly records: GovernedRecordsService) {}
  @Get()
  @ApiOperation({ summary: 'List job-retention history and choices' })
  @ProjectedResponse(GovernedRecordPageDto)
  list(@Req() req: GovernedRequest, @Query() query: RecordQueryDto) {
    return this.records.list(req, query);
  }
  @Post('draft')
  @ApiOperation({ summary: 'Draft job-retention' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  draft(@Req() req: GovernedRequest, @Body() dto: DraftJobRetentionDto) {
    return this.records.write(req, dto.intent_id, {
      content: {
        subject: dto.queue,
        first: dto.completedRetentionDays,
        second: dto.terminalRetentionDays,
        reason: dto.reason.trim(),
      },
    });
  }
  @Post('publish')
  @ApiOperation({ summary: 'Publish a job-retention draft' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  publish(@Req() req: GovernedRequest, @Body() dto: GovernedRecordDecisionDto) {
    return this.records.write(req, dto.intent_id, {
      decision: 'PUBLISHED',
      id: dto.draftId,
    });
  }
  @Post('withdraw')
  @ApiOperation({ summary: 'Withdraw a job-retention draft' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  withdraw(
    @Req() req: GovernedRequest,
    @Body() dto: GovernedRecordDecisionDto,
  ) {
    return this.records.write(req, dto.intent_id, {
      decision: 'WITHDRAWN',
      id: dto.draftId,
    });
  }
}
