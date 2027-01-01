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
import { SupabaseGuard } from '../../auth/supabase.guard';
import { EffectCardinality } from '../../activities/activities-operations';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  GovernedFamily,
  GovernedStandingGuard,
  type GovernedRequest,
} from '../../queues/governed-standing.guard';
import { GovernedRecordsService } from '../../queues/governed-records.service';
import {
  RecordQueryDto,
  GovernedRecordPageDto,
  GovernedResultDto,
  GovernedRecordDecisionDto,
} from '../../queues/dto/governed-record.dto';
import { DraftEvidenceHoldDto } from './dto/governed-evidence-holds.dto';

@ApiTags('Governed records')
@ApiBearerAuth('supabase-jwt')
@Controller('governed/evidence-holds')
@EffectCardinality('ZERO_OR_ONE')
@GovernedFamily('evidence-holds')
@UseGuards(SupabaseGuard, GovernedStandingGuard)
export class EvidenceHoldsController {
  constructor(private readonly records: GovernedRecordsService) {}
  @Get()
  @ApiOperation({ summary: 'List evidence-holds history and choices' })
  @ProjectedResponse(GovernedRecordPageDto)
  list(@Req() req: GovernedRequest, @Query() query: RecordQueryDto) {
    return this.records.list(req, query);
  }
  @Post('draft')
  @ApiOperation({ summary: 'Draft evidence-holds' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  draft(@Req() req: GovernedRequest, @Body() dto: DraftEvidenceHoldDto) {
    return this.records.write(req, dto.intent_id, {
      content: {
        subject: dto.targetId.toLowerCase(),
        expires: new Date(dto.expiresAt),
        reason: dto.purpose.trim(),
      },
    });
  }
  @Post('publish')
  @ApiOperation({ summary: 'Publish a evidence-holds draft' })
  @ProjectedResponse(GovernedResultDto, { created: true })
  publish(@Req() req: GovernedRequest, @Body() dto: GovernedRecordDecisionDto) {
    return this.records.write(req, dto.intent_id, {
      decision: 'PUBLISHED',
      id: dto.draftId,
    });
  }
  @Post('withdraw')
  @ApiOperation({ summary: 'Withdraw a evidence-holds draft' })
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
