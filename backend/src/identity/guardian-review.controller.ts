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
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import {
  GuardianReviewDto,
  GuardianReviewPageDto,
  GuardianReviewResultDto,
  ReviewQueryDto,
} from './dto/guardian-review.dto';
import { GuardianReviewService } from './guardian-review.service';
import { identityRelationshipsEnabled } from './learner-relationship-live-set.helper';
import { operationDisabled } from './identity-requirement-gate';

function scope(req: RoleScopedRequest, school: string) {
  if (!identityRelationshipsEnabled()) throw operationDisabled();
  return {
    tenant: requestTenantId(req),
    actor: requestGrantPrincipalId(req).toLowerCase(),
    school: school.toLowerCase(),
  };
}

@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named guardian reviewer required' })
@Controller('identity/schools/:organizationId/guardian-reviews')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class GuardianReviewController {
  constructor(private readonly reviews: GuardianReviewService) {}

  @Get()
  @ApiOperation({
    summary: 'Page current guardian relationships for independent review',
  })
  @ApiOkResponse({ type: GuardianReviewPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Param('organizationId', ParseUUIDPipe) school: string,
    @Query() query: ReviewQueryDto,
  ) {
    return this.reviews.list(scope(req, school), query.after);
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Propose or independently confirm a guardian hold or withdrawal',
  })
  @ApiOkResponse({ type: GuardianReviewResultDto })
  decide(
    @Req() req: RoleScopedRequest,
    @Param('organizationId', ParseUUIDPipe) school: string,
    @Body() body: GuardianReviewDto,
  ) {
    return this.reviews.decide(scope(req, school), body);
  }
}
