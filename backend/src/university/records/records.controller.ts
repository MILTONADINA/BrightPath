/**
 * J150, J151, J155, J156: lists, pickers and withdrawal. Every route asks the person the school named for the
 * family; a write also asks this session's second factor.
 */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { requireIdempotencyKey } from '../../institution-rules/institution-rules-scope.helper';
import {
  UniversityRecordChoicePageDto,
  UniversityRecordChoiceQueryDto,
  UniversityRecordListQueryDto,
  UniversityRecordPageDto,
  UniversityRecordSchoolListDto,
  UniversityRecordWithdrawalDto,
  UniversityRecordWithdrawnDto,
} from './dto/university-records.dto';
import { replayedWhileNamed, type RecordRequest } from './records.authority';
import { UniversityRecordChoicesService } from './records.choices.service';
import { actingRecordContext, recordContext } from './records.context';
import { RECORD_FAMILIES } from './records.families';
import { AnyRecordFamily, UniversityRecordsGuard } from './records.guard';
import { UniversityRecordsPublishedService } from './records.published.service';
import { namedSchools } from './records.schools.helper';
import { PrismaService } from '../../prisma/prisma.service';

const KEY = { name: 'Idempotency-Key', required: true };

@ApiTags('University records')
@ApiBearerAuth('supabase-jwt')
@Controller('university/records')
@UseGuards(SupabaseGuard, UniversityRecordsGuard)
export class UniversityRecordsController {
  constructor(
    private readonly published: UniversityRecordsPublishedService,
    private readonly choices: UniversityRecordChoicesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('schools')
  @AnyRecordFamily()
  @ApiOperation({ summary: 'Schools where the caller is a named person' })
  @ProjectedResponse(UniversityRecordSchoolListDto)
  async schools(@Req() req: RecordRequest) {
    return {
      items: await namedSchools(this.prisma, req.user, RECORD_FAMILIES),
    };
  }

  @Get('choices')
  @ApiOperation({ summary: 'A paged list a record reference is picked from' })
  @ProjectedResponse(UniversityRecordChoicePageDto)
  pickList(
    @Req() req: RecordRequest,
    @Query() query: UniversityRecordChoiceQueryDto,
  ) {
    return this.choices.page(recordContext(req, query.organization_id), query);
  }

  @Get()
  @ApiOperation({ summary: 'Published records of one family' })
  @ProjectedResponse(UniversityRecordPageDto)
  list(
    @Req() req: RecordRequest,
    @Query() query: UniversityRecordListQueryDto,
  ) {
    return this.published.list(
      recordContext(req, query.organization_id),
      query.family,
      query,
    );
  }

  @Post(':recordId/withdrawals')
  @ReplayedThrough(replayedWhileNamed)
  @ApiOperation({ summary: 'Withdraw a published record with a reason' })
  @ApiHeader(KEY)
  @ProjectedResponse(UniversityRecordWithdrawnDto, { created: true })
  withdraw(
    @Req() req: RecordRequest,
    @Param('recordId', new ParseUUIDPipe()) recordId: string,
    @Body() dto: UniversityRecordWithdrawalDto,
  ) {
    requireIdempotencyKey(req);
    return this.published.withdraw(
      actingRecordContext(req, dto.organization_id),
      req,
      recordId,
      dto,
    );
  }
}
