import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { recruitmentActorOf } from './recruitment-actor.helper';
import {
  RecruitmentCapabilityGuard,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import {
  ListRecruitmentOffersQueryDto,
  OfferIntentLookupQueryDto,
} from './recruitment-offer-reads.dto';
import { RecruitmentOfferReadsService } from './recruitment-offer-reads.service';
import {
  RecruitmentOfferIntentOutcomeDto,
  RecruitmentOfferPageDto,
} from './recruitment-offer-response.dto';

/**
 * BPA-RECRUITMENT offer reads (staff). Routes are relative to /api/v1. Read-only;
 * they never issue, decide or convert an offer.
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/offers')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.offer.issue')
@AdmitsSchoolGrant('recruitment.offer.issue')
export class RecruitmentOfferReadsController {
  constructor(private readonly service: RecruitmentOfferReadsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List offer versions in scope, optionally by application or state (keyset, at most 100)',
  })
  @ApiOkResponse({ type: RecruitmentOfferPageDto })
  list(
    @Query() query: ListRecruitmentOffersQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferPageDto> {
    return this.service.list(recruitmentActorOf(req), query);
  }

  @Get('intents/:intentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Reconcile a lost response: the offer an earlier intent acted on and its current state; 404 means nothing was recorded, so it is safe to retry',
  })
  @ApiParam({ name: 'intentId', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentOfferIntentOutcomeDto })
  reconcile(
    @Param('intentId', ParseUUIDPipe) intentId: string,
    @Query() query: OfferIntentLookupQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferIntentOutcomeDto> {
    return this.service.reconcile(recruitmentActorOf(req), intentId, query);
  }
}
