import {
  Body,
  type CanActivate,
  Controller,
  type ExecutionContext,
  Get,
  HttpCode,
  Injectable,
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
  GuardianAccessPausedDto,
  GuardianAccessPausedQueryDto,
  GuardianReviewDto,
  GuardianReviewPageDto,
  GuardianReviewResultDto,
  ReviewQueryDto,
} from './dto/guardian-review.dto';
import { GuardianReviewService } from './guardian-review.service';
import { GuardianReviewProofGuard } from './guardian-review-proof.guard';

function scope(req: RoleScopedRequest, school: string) {
  return {
    tenant: requestTenantId(req),
    actor: requestGrantPrincipalId(req).toLowerCase(),
    school: school.toLowerCase(),
  };
}

/** Runs after proof but before the global response cache. */
@Injectable()
class ReviewDecisionGuard implements CanActivate {
  constructor(private readonly reviews: GuardianReviewService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<
      RoleScopedRequest & {
        params: { organizationId: string };
        body?: GuardianReviewDto;
      }
    >();
    await this.reviews.checkDecisionScope(
      scope(req, req.params.organizationId),
      req.body,
    );
    return true;
  }
}

@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named guardian reviewer required' })
@Controller('identity/schools/:organizationId/guardian-reviews')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard, GuardianReviewProofGuard)
export class GuardianReviewController {
  constructor(private readonly reviews: GuardianReviewService) {}

  @Get()
  @ApiOperation({
    summary: 'Page guardian holds, or the links a reviewer can hold',
  })
  @ApiOkResponse({ type: GuardianReviewPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Param('organizationId', ParseUUIDPipe) school: string,
    @Query() query: ReviewQueryDto,
  ) {
    return this.reviews.list(scope(req, school), query);
  }

  @Post()
  @UseGuards(ReviewDecisionGuard)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Hold a guardian link, or decide it as a second reviewer',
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

@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@Controller('identity/me/guardian-access')
@UseGuards(SupabaseGuard)
export class GuardianAccessPausedController {
  constructor(private readonly reviews: GuardianReviewService) {}

  @Get()
  @ApiOperation({ summary: 'Learners whose access is paused for the caller' })
  @ApiOkResponse({ type: GuardianAccessPausedDto })
  paused(
    @Req() req: RoleScopedRequest,
    @Query() query: GuardianAccessPausedQueryDto,
  ) {
    return this.reviews.paused(
      requestTenantId(req),
      requestGrantPrincipalId(req).toLowerCase(),
      query,
    );
  }
}
