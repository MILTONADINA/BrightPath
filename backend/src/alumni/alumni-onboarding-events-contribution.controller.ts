import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import * as routes from './alumni-onboarding-events-contribution-routes.helper';
import {
  AlumniOnboardAcceptInvitationDto,
  AlumniOnboardFieldParamDto,
  AlumniOnboardFieldPublicationDto,
  AlumniOnboardIssueInvitationDto,
} from './dto/alumni-onboarding-events-contribution.dto';
import * as docs from './alumni-onboarding-events-contribution.swagger';

/**
 * Feature 48 onboarding (FR-001..FR-004). Every route is compiled but
 * unadmitted: the release guard answers RELEASE.OPERATION.DISABLED until a
 * signed profile enables `alumni.onboarding.enabled`. Eligibility creation has
 * no route at all (server job only).
 */
@ApiTags('Alumni onboarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse(docs.NOT_FOUND)
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.onboarding.enabled')
export class AlumniOnboardingEventsContributionController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
  ) {}

  @Post('invitations')
  @AdmitsSchoolGrant('alumni.invite')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(docs.ISSUE_OPERATION)
  @ApiResponse(docs.ISSUE_RESPONSE)
  async issue(
    @Body() body: AlumniOnboardIssueInvitationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.issueRoute(this.prisma, this.audit, this.grants, body, req);
  }

  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @SkipRoles()
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(docs.ACCEPT_OPERATION)
  @ApiResponse(docs.ACCEPT_RESPONSE)
  accept(
    @Body() body: AlumniOnboardAcceptInvitationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.acceptRoute(this.prisma, this.audit, body, req);
  }

  @Put('me/field-publications/:field')
  @SkipRoles()
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(docs.PUT_FIELD_OPERATION)
  @ApiResponse(docs.PUT_FIELD_RESPONSE)
  putField(
    @Param() params: AlumniOnboardFieldParamDto,
    @Body() body: AlumniOnboardFieldPublicationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.putFieldRoute(this.prisma, this.audit, params, body, req);
  }
}
