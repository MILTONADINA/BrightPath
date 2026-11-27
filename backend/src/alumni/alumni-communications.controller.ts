import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  ALUMNI_COMMUNICATION_PURPOSES,
  type AlumniCommunicationPurpose,
} from '../common/capabilities/alumni-jobs-community.capabilities';
import {
  AlumniCommunicationConsentDto,
  AlumniNewsletterApproveDto,
  AlumniNewsletterComposeDto,
} from './dto/alumni-jobs-community.dto';
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  alumniJcActorFrom,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import {
  approveNewsletter,
  composeNewsletter,
} from './alumni-newsletter.helper';
import { changePurposeConsent } from './alumni-communication-consent.helper';
import {
  AlumniJcConsentChangeDto,
  AlumniJcNewsletterApprovalDto,
  AlumniJcNewsletterStateDto,
} from './dto/alumni-jobs-community-response.dto';

const PURPOSE_ENUM = Object.fromEntries(
  ALUMNI_COMMUNICATION_PURPOSES.map((p) => [p, p]),
) as Record<AlumniCommunicationPurpose, AlumniCommunicationPurpose>;

/**
 * BPB-ALUMNI-JOBS-COMMUNITY communications (FR-005..FR-007, US-47.3, US-47.4).
 * Dispatch has NO route: it runs only in the durable job
 * (alumni-consent-dispatch.helper.ts). There is deliberately no
 * `/alumni/communications/dispatch` path.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found or disabled' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniCommunicationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS)
    private readonly ports: AlumniJobsCommunityPorts,
  ) {}

  private get deps(): AlumniJcDeps {
    return { prisma: this.prisma, audit: this.audit, ports: this.ports };
  }

  @Post('newsletters')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Compose a newsletter from approved content kinds (alumni.newsletter.compose)',
  })
  @ApiCreatedResponse({ type: AlumniJcNewsletterStateDto })
  compose(
    @Body() body: AlumniNewsletterComposeDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcNewsletterStateDto> {
    return composeNewsletter(this.deps, alumniJcActorFrom(req), body);
  }

  @Post('newsletters/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Approve a newsletter and queue it for consenting alumni (alumni.newsletter.approve)',
  })
  @ApiOkResponse({ type: AlumniJcNewsletterApprovalDto })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniNewsletterApproveDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcNewsletterApprovalDto> {
    return approveNewsletter(
      this.deps,
      alumniJcActorFrom(req),
      id,
      body,
      new Date(),
    );
  }

  @Put('me/communication-consents/:purpose')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'purpose', enum: ALUMNI_COMMUNICATION_PURPOSES })
  @ApiOperation({
    summary: 'Grant or withdraw one purpose consent with its frequency',
  })
  @ApiOkResponse({ type: AlumniJcConsentChangeDto })
  consent(
    @Param('purpose', new ParseEnumPipe(PURPOSE_ENUM))
    purpose: AlumniCommunicationPurpose,
    @Body() body: AlumniCommunicationConsentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcConsentChangeDto> {
    return changePurposeConsent(
      this.deps,
      alumniJcActorFrom(req),
      purpose,
      body,
      new Date(),
    );
  }
}
