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
import { DraftWebhookRetentionDto } from './dto/governed-webhook-retention.dto';

@ApiTags('Governed records')
@ApiBearerAuth('supabase-jwt')
@Controller('governed/webhook-retention')
@EffectCardinality('ZERO_OR_ONE')
@GovernedFamily('webhook-retention')
@UseGuards(SupabaseGuard, GovernedStandingGuard)
export class WebhookRetentionController {
  constructor(private readonly records: GovernedRecordsService) {}
  @Get()
  @ApiOperation({ summary: 'List webhook-retention history and choices' })
  @ProjectedResponse(GovernedRecordPageDto)
  list(@Req() req: GovernedRequest, @Query() query: RecordQueryDto) {
    return this.records.list(req, query);
  }
  @Post('draft')
  @ApiOperation({ summary: 'Draft webhook-retention' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  draft(@Req() req: GovernedRequest, @Body() dto: DraftWebhookRetentionDto) {
    return this.records.write(req, dto.intent_id, {
      content: {
        subject: 'default',
        first: dto.outboxRetentionDays,
        second: dto.historyRetentionDays,
        reason: dto.decisionRef.trim(),
      },
    });
  }
  @Post('publish')
  @ApiOperation({ summary: 'Publish a webhook-retention draft' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  publish(@Req() req: GovernedRequest, @Body() dto: GovernedRecordDecisionDto) {
    return this.records.write(req, dto.intent_id, {
      decision: 'PUBLISHED',
      id: dto.draftId,
    });
  }
  @Post('withdraw')
  @ApiOperation({ summary: 'Withdraw a webhook-retention draft' })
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
