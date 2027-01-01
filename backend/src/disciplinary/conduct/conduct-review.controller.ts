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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperationDisabled } from '../../common/decorators/release-operation-disabled.decorator';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { ConductAuthorityReceiptDto } from './conduct-authority.dto';
import {
  ConductReviewPageDto,
  ConductReviewQueryDto,
} from './conduct-review-list.dto';
import { ConductReviewListService } from './conduct-review-list.service';
import { ConductReviewDto } from './conduct-review.dto';
import { ConductReviewService, reviewReplay } from './conduct-review.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@Controller('disciplinary/conduct/record-reviews')
@ReleaseOperationDisabled('conduct.authority.catalogue_pending')
@UseGuards(SupabaseGuard, SchoolDutyFactorGuard)
export class ConductReviewController {
  constructor(
    private readonly reviews: ConductReviewService,
    private readonly lists: ConductReviewListService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Read school conduct review choices, decisions or my responsibilities',
  })
  @ApiOkResponse({ type: ConductReviewPageDto })
  @ProjectResponseOnto(ConductReviewPageDto)
  list(@Req() req: Request, @Query() query: ConductReviewQueryDto) {
    return this.lists.list(req, query);
  }

  @Post()
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ReplayedThrough(reviewReplay)
  @ApiOperation({ summary: 'Draft, approve or end a conduct record decision' })
  @ApiCreatedResponse({ type: ConductAuthorityReceiptDto })
  @ProjectResponseOnto(ConductAuthorityReceiptDto)
  submit(@Req() req: Request, @Body() dto: ConductReviewDto) {
    return this.reviews.submit(req, dto);
  }
}
