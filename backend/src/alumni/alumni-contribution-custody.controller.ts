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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ALUMNI_CONTRIBUTION_CAPABILITIES as CAP,
  RequiresAlumniContributionCapability,
} from '../common/capabilities/alumni-contribution.capabilities';
import { CorrectInKindDto } from './dto/alumni-contribution-custody.dto';
import {
  ALUMNI_CONTRIBUTION_COMPLETE_RESPONSE_SCHEMA,
  AlumniContributionCompleteRequestDto,
  AlumniContributionEngagementTransitionResponseDto,
  AlumniContributionInKindCompleteResponseDto,
} from './dto/alumni-contribution-engagement.dto';
import { correctInKindAcceptance } from './alumni-contribution-correction.helper';
import {
  ALUMNI_CONTRIBUTION_WRITE_THROTTLE,
  contributionRouteContext,
  dispatchComplete,
} from './alumni-contribution-engagement.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiExtraModels(
  AlumniContributionInKindCompleteResponseDto,
  AlumniContributionEngagementTransitionResponseDto,
)
@Controller('alumni/contributions')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionCustodyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.COMPLETE)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'Complete by family: in-kind custody evidence (FR-008) or engagement SCHEDULED -> COMPLETED_EVIDENCED with required evidence (FR-001)',
  })
  @ApiOkResponse({ schema: ALUMNI_CONTRIBUTION_COMPLETE_RESPONSE_SCHEMA })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniContributionCompleteRequestDto,
    @Req() req: RoleScopedRequest,
  ) {
    return dispatchComplete(
      { prisma: this.prisma, audit: this.audit },
      contributionRouteContext(req),
      id,
      body,
    );
  }

  @Post(':id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequiresAlumniContributionCapability(CAP.CORRECT)
  @Throttle(ALUMNI_CONTRIBUTION_WRITE_THROTTLE)
  @ApiOperation({
    summary:
      'Append a linked correction to an in-kind acceptance; the original is retained (FR-008)',
  })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CorrectInKindDto,
    @Req() req: RoleScopedRequest,
  ) {
    return correctInKindAcceptance(
      { prisma: this.prisma, audit: this.audit },
      contributionRouteContext(req),
      id,
      body,
    );
  }
}
