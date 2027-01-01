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
import { RecruitmentConversionService } from './recruitment-conversion.service';
import { OfferIntentDto } from './recruitment-offer.dto';
import { RecruitmentConversionViewDto } from './recruitment-offer-response.dto';
import { RecruitmentReplay } from './recruitment-replay-view.helper';

/**
 * BPA-RECRUITMENT hiring-to-employment conversion (staff). Creates one
 * employment relationship and no role or account (FR-002).
 */
@ApiTags('Recruitment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('recruitment/offers')
@UseGuards(SupabaseGuard, RolesGuard, RecruitmentCapabilityGuard)
@RequireRecruitmentCapability('recruitment.conversion.complete')
@AdmitsSchoolGrant('recruitment.conversion.complete')
export class RecruitmentConversionController {
  constructor(private readonly service: RecruitmentConversionService) {}

  @Post(':id/conversion')
  @RecruitmentReplay('recruitment.conversion.complete', 'offer')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Convert an accepted offer into exactly one employment relationship; no role or access is granted (FR-002)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecruitmentConversionViewDto })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: OfferIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentConversionViewDto> {
    return this.service.complete(recruitmentActorOf(req), id, body);
  }

  @Post(':id/conversion/abandon')
  @RecruitmentReplay('recruitment.conversion.complete', 'offer')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Mark an accepted offer conversion abandoned; explicit and recoverable by a later complete (FR-002)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecruitmentConversionViewDto })
  abandon(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: OfferIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<RecruitmentConversionViewDto> {
    return this.service.abandon(recruitmentActorOf(req), id, body);
  }
}
