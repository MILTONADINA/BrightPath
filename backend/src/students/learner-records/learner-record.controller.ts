import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EffectCardinality } from '../../activities/activities-operations';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { isImpersonatedRequest } from '../../common/request-identity';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  AchievementDraftDto,
  CertificateDraftDto,
  LearnerRecordListQueryDto,
  MembershipDraftDto,
  PublishLearnerRecordDto,
} from './dto/learner-record.dto';
import {
  LearnerRecordListDto,
  LearnerRecordPublicationViewDto,
  LearnerRecordVersionViewDto,
} from './dto/learner-record-response.dto';
import { LearnerRecordListService } from './learner-record-list.service';
import { LearnerRecordRefusal } from './learner-record.refusal';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { LearnerRecordsService } from './learner-records.service';
import {
  LEARNER_RECORD_FAMILIES,
  type LearnerRecordFamily,
} from './learner-record.types';

const caller = (req: Request) =>
  [
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
  ] as const;

/** Who drafts: a support impersonation session is refused, as at publication. */
const drafter = (req: Request) => {
  if (isImpersonatedRequest(req))
    throw new LearnerRecordRefusal('LEARNER_RECORD.AUTHORITY.NOT_GRANTED');
  return caller(req);
};

const FAMILY = new ParseEnumPipe(
  Object.fromEntries(LEARNER_RECORD_FAMILIES.map((name) => [name, name])),
);

/**
 * Feature 03 FR-017. No role list: authority comes from the drafting grant and
 * the school's named approver, checked in the services. The global release
 * admission guard refuses these routes until the catalogue admits them.
 */
@ApiTags('Learner records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description:
    'LEARNER_RECORD.AUTHORITY.NOT_GRANTED, APPROVER.NOT_NAMED or PUBLISH.SELF',
})
@Controller('learner-records')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard)
export class LearnerRecordController {
  constructor(
    private readonly records: LearnerRecordsService,
    private readonly publications: LearnerRecordPublicationService,
    private readonly lists: LearnerRecordListService,
  ) {}

  @Post('student-achievement/versions')
  @ApiOperation({ summary: 'Draft a version of a student achievement' })
  @ProjectedResponse(LearnerRecordVersionViewDto, { created: true })
  draftAchievement(@Body() dto: AchievementDraftDto, @Req() req: Request) {
    return this.records.draft(...drafter(req), 'student-achievement', dto);
  }

  @Post('student-certificate/versions')
  @ApiOperation({ summary: 'Draft a version of a school certificate' })
  @ProjectedResponse(LearnerRecordVersionViewDto, { created: true })
  draftCertificate(@Body() dto: CertificateDraftDto, @Req() req: Request) {
    return this.records.draft(...drafter(req), 'student-certificate', dto);
  }

  @Post('sports-team-membership/versions')
  @ApiOperation({ summary: 'Draft a version of a sports team membership' })
  @ProjectedResponse(LearnerRecordVersionViewDto, { created: true })
  draftMembership(@Body() dto: MembershipDraftDto, @Req() req: Request) {
    return this.records.draft(...drafter(req), 'sports-team-membership', dto);
  }

  @Post(':family/versions/:versionId/publication')
  @ApiOperation({ summary: 'Publish a drafted version as a second person' })
  @ApiParam({ name: 'family', enum: LEARNER_RECORD_FAMILIES })
  @ProjectedResponse(LearnerRecordPublicationViewDto, { created: true })
  publish(
    @Param('family', FAMILY) family: LearnerRecordFamily,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: PublishLearnerRecordDto,
    @Req() req: Request,
  ) {
    return this.publications.publish(...caller(req), family, versionId, dto);
  }

  @Get(':family/versions')
  @ApiOperation({ summary: 'List the versions held by one school' })
  @ApiParam({ name: 'family', enum: LEARNER_RECORD_FAMILIES })
  @ProjectedResponse(LearnerRecordListDto)
  list(
    @Param('family', FAMILY) family: LearnerRecordFamily,
    @Query() query: LearnerRecordListQueryDto,
    @Req() req: Request,
  ) {
    return this.lists.list(...caller(req), family, query);
  }
}
