import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { EffectCardinality } from '../../activities/activities-operations';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsAccessDecisions } from './access-decisions.service';
import { type AccessRequest, LmsAccessGuard } from './access-guard';
import { accessPage } from './access-page';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { accessReplay } from './access-replay';
import {
  AccessDraftDto,
  AccessPageDto,
  AccessPageQuery,
  AccessPublishDto,
  AccessReceiptDto,
} from './lms-access.dto';

@ApiTags('LMS Access')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'A current school nomination is required.',
})
@ApiParam({ name: 'family', enum: ['guardian_access', 'accommodations'] })
@Controller('lms/access/:family')
@UseGuards(SupabaseGuard, LmsAccessGuard)
export class LmsAccessController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly decisions: LmsAccessDecisions,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List protected school access history or scoped choices',
  })
  @ProjectedResponse(AccessPageDto)
  list(@Req() req: AccessRequest, @Query() q: AccessPageQuery) {
    return accessPage(this.prisma, req.accessActor, q);
  }

  @Post('drafts')
  @ReplayedThrough(accessReplay('draft'))
  @EffectCardinality('ZERO_OR_ONE')
  @ApiOperation({ summary: 'Draft an access policy, decision or withdrawal' })
  @ProjectedResponse(AccessReceiptDto, { created: true })
  draft(@Req() req: AccessRequest, @Body() dto: AccessDraftDto) {
    return this.decisions.draft(req.accessActor, dto);
  }

  @Post('publication')
  @ReplayedThrough(accessReplay('publication'))
  @EffectCardinality('ZERO_OR_ONE')
  @ApiOperation({ summary: 'Publish another approver’s current access draft' })
  @ProjectedResponse(AccessReceiptDto, { created: true })
  publish(@Req() req: AccessRequest, @Body() dto: AccessPublishDto) {
    return this.decisions.publish(req.accessActor, dto);
  }
}
