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
import { RecordOfferDeliveryDto } from './recruitment-delivery.dto';
import { RecruitmentDeliveriesService } from './recruitment-deliveries.service';
import { RecruitmentOfferDeliveryResultDto } from './recruitment-offer-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT offer delivery results (staff, ADR-005 BFF session). Routes are
 * relative to /api/v1. Recording a result never changes the offer state or terms (FR-004).
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/offers')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.offer.issue')
@AdmitsSchoolGrant('recruitment.offer.issue')
export class RecruitmentDeliveriesController {
  constructor(private readonly service: RecruitmentDeliveriesService) {}

  @Post(':id/deliveries')
  @RecruitmentReplay('recruitment.offer.issue', 'offer')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record a notification delivery result for an issued offer; delivered only with a receipt; the offer state and terms are unchanged (idempotent by intent_id, FR-004)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentOfferDeliveryResultDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordOfferDeliveryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentOfferDeliveryResultDto> {
    return this.service.record(recruitmentActorOf(req), id, body);
  }
}
