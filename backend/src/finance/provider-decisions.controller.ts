import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ProviderDraftDto,
  ProviderPublishDto,
  ProviderPageDto,
  ProviderReceiptDto,
  ProviderQueryDto,
} from './provider-decisions.dto';
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  ProviderDecisionGuard,
  ProviderDuty,
} from './provider-decisions.guard';

@ApiTags('Provider decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/provider-decisions')
@Throttle({ medium: { limit: 30, ttl: 60_000 } })
@UseGuards(SupabaseGuard, ProviderDecisionGuard)
@RequireMfaProof()
export class ProviderDecisionsController {
  constructor(private readonly service: ProviderDecisionsService) {}
  @Get()
  @ProviderDuty('list')
  @ProjectedResponse(ProviderPageDto)
  list(
    @Req() req: AuthenticatedRequest,
    @Query() dto: ProviderQueryDto,
  ): Promise<ProviderPageDto> {
    return this.service.list(req, dto);
  }
  @Post()
  @ProviderDuty('draft')
  @ProjectedResponse(ProviderReceiptDto, { created: true })
  draft(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDraftDto,
  ): Promise<ProviderReceiptDto> {
    return this.service.draft(req, dto);
  }
  @Post('publications')
  @ProviderDuty('publish')
  @ProjectedResponse(ProviderReceiptDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderPublishDto,
  ): Promise<ProviderReceiptDto> {
    return this.service.publish(req, dto.draft_id);
  }
}
