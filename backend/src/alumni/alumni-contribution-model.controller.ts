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
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiOkResponse,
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
import {
  CreateContributionOfferDto,
  LinkFinanceContributionDto,
} from './dto/alumni-contribution-model.dto';
import {
  ALUMNI_CONTRIBUTION_ACCEPT_RESPONSE_SCHEMA,
  AlumniContributionAcceptRequestDto,
  AlumniContributionEngagementTransitionResponseDto,
  AlumniContributionInKindAcceptResponseDto,
  AlumniContributionOfferResponseDto,
} from './dto/alumni-contribution-engagement.dto';
import { AlumniContributionFinanceLinkResponseDto } from './dto/alumni-contribution-response.dto';
import {
  offerContribution,
  UNCONFIGURED_CONTRIBUTION_PORTS,
} from './alumni-contribution-model.helper';
import {
  ALUMNI_CONTRIBUTION_WRITE_THROTTLE,
  contributionRouteContext,
  dispatchAccept,
} from './alumni-contribution-engagement.helper';
import {
  linkFinanceContribution,
  UNCONFIGURED_FINANCE_LINK_PORTS,
} from './alumni-finance-link.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiExtraModels(
  AlumniContributionInKindAcceptResponseDto,
  AlumniContributionEngagementTransitionResponseDto,
)
@Controller('alumni')
@UseAlumniContributionGuards()
export class AlumniContributionModelController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // Canonical spec path. The DEPRECATED `contribution-offers` alias is served
  // by AlumniContributionOfferAliasController through the same helper.
  @Post(':alumniId/contributions/offers')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.OFFER)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'Record an in-kind or engagement offer (OFFERED; never settled money).',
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

  @Post('contributions/:id/accept')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.ACCEPT)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'Accept by family: in-kind versioned acceptance (FR-008) or engagement OFFERED -> SCHEDULED (FR-001)',
  })
  @ApiOkResponse({ schema: ALUMNI_CONTRIBUTION_ACCEPT_RESPONSE_SCHEMA })
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniContributionAcceptRequestDto,
    @Req() req: RoleScopedRequest,
  ) {
    return dispatchAccept(
      { prisma: this.prisma, audit: this.audit },
      contributionRouteContext(req),
      id,
      body,
    );
  }

  @Post('contributions/finance-links')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.LINK_FINANCE)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'Link a monetary contribution to one exact finance settlement (FR-005, US-44.3)',
  })
  @ApiCreatedResponse({ type: AlumniContributionFinanceLinkResponseDto })
  linkFinance(
    @Body() body: LinkFinanceContributionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return linkFinanceContribution(
      {
        prisma: this.prisma,
        audit: this.audit,
        ports: UNCONFIGURED_FINANCE_LINK_PORTS,
      },
      contributionRouteContext(req),
      body,
    );
  }
}
