import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { UseAlumniContributionGuards } from '../common/capabilities/alumni-contribution-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ALUMNI_CONTRIBUTION_CAPABILITIES as CAP,
  RequiresAlumniContributionCapability,
} from '../common/capabilities/alumni-contribution.capabilities';
import { CreateContributionOfferDto } from './dto/alumni-contribution-model.dto';
import { AlumniContributionOfferResponseDto } from './dto/alumni-contribution-engagement.dto';
import {
  offerContribution,
  UNCONFIGURED_CONTRIBUTION_PORTS,
} from './alumni-contribution-model.helper';
import {
  ALUMNI_CONTRIBUTION_WRITE_THROTTLE,
  contributionRouteContext,
} from './alumni-contribution-engagement.helper';

/**
 * Feature 44: DEPRECATED alias `POST /alumni/:alumniId/contribution-offers`
 * for the canonical `POST /alumni/:alumniId/contributions/offers`. It carries
 * the same guards, role, capability and throttle and runs the same helper, so
 * the two paths can never diverge. Kept as its own handler (one compile-time
 * path per route) until clients move to the canonical path.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseAlumniContributionGuards()
export class AlumniContributionOfferAliasController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post(':alumniId/contribution-offers')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.OFFER)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'DEPRECATED alias of POST /alumni/{alumniId}/contributions/offers (OFFERED; never settled money)',
    deprecated: true,
  })
  @ApiCreatedResponse({ type: AlumniContributionOfferResponseDto })
  offer(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() body: CreateContributionOfferDto,
    @Req() req: RoleScopedRequest,
  ) {
    return offerContribution(
      {
        prisma: this.prisma,
        audit: this.audit,
        ports: UNCONFIGURED_CONTRIBUTION_PORTS,
      },
      { ...contributionRouteContext(req), alumniId },
      body,
    );
  }
}
