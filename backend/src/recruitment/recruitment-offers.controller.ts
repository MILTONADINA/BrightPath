import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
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
  AcceptRecruitmentOfferDto,
  IssueRecruitmentOfferDto,
  OfferIntentDto,
} from './recruitment-offer.dto';
import { RecruitmentOffersService } from './recruitment-offers.service';
import { RecruitmentOfferViewDto } from './recruitment-offer-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT offers (staff, ADR-005 BFF session). Routes are relative to
 * /api/v1. Each offer is issued once with immutable terms; accept, reject and
 * withdraw are idempotent state moves from `issued` (FR-003, FR-004).
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/offers')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.offer.issue')
@AdmitsSchoolGrant('recruitment.offer.issue')
export class RecruitmentOffersController {
  constructor(private readonly service: RecruitmentOffersService) {}

  @Post()
  @RecruitmentReplay('recruitment.offer.issue', 'offer')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Issue an immutable offer under a published requisition (idempotent by intent_id, FR-003)',
  })
  @ApiCreatedResponse({ type: RecruitmentOfferViewDto })
  issue(
    @Body() body: IssueRecruitmentOfferDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferViewDto> {
    return this.service.issue(recruitmentActorOf(req), body);
  }

  @Post(':id/accept')
  @RecruitmentReplay('recruitment.offer.issue', 'offer')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record candidate acceptance of the exact terms version with an evidence reference (FR-003)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentOfferViewDto })
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AcceptRecruitmentOfferDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferViewDto> {
    return this.service.accept(recruitmentActorOf(req), id, body);
  }

  @Post(':id/reject')
  @RecruitmentReplay('recruitment.offer.issue', 'offer')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record rejection of an issued offer (FR-003)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentOfferViewDto })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: OfferIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferViewDto> {
    return this.service.reject(recruitmentActorOf(req), id, body);
  }

  @Post(':id/withdraw')
  @RecruitmentReplay('recruitment.offer.withdraw', 'offer')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireRecruitmentCapability('recruitment.offer.withdraw')
  @AdmitsSchoolGrant('recruitment.offer.withdraw')
  @ApiOperation({ summary: 'Withdraw an issued offer (FR-003)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentOfferViewDto })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: OfferIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferViewDto> {
    return this.service.withdraw(recruitmentActorOf(req), id, body);
  }
}
