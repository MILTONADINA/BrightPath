import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdmissionsIdempotencyKeyGuard } from '../admissions/admissions-idempotency-key.guard';
import { AdmissionsPolicyPublicationService } from '../admissions/admissions-policy-publication.service';
import { AdmissionsPublicationAuthorshipService } from '../admissions/admissions-publication-authorship.service';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  PublishEvidenceCriteriaDto,
  RecordEvidenceCriteriaDto,
} from './dto/evidence-criteria.dto';
import {
  PublicationRecordDto,
  PublicationRecordsPageDto,
  PublicationRecordsQueryDto,
  PublishedPolicyVersionDto,
} from './dto/publication-view.dto';
import {
  PUBLICATION_WRITE_LIMIT,
  publicationActor,
} from './publication-request.helper';
import { AdmissionsPublicationRecordsService } from './publication-records.service';

/** J118, feature 04 FR-026: a school's own evidence criteria. */
@ApiTags('Admissions policy set-up')
@ApiBearerAuth('supabase-jwt')
@Controller('admissions/schools/:organizationId/evidence-criteria')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class EvidenceCriteriaPublicationController {
  constructor(
    private readonly records: AdmissionsPublicationRecordsService,
    private readonly authorship: AdmissionsPublicationAuthorshipService,
    private readonly publisher: AdmissionsPolicyPublicationService,
  ) {}

  @Get('records')
  @ApiOperation({ summary: 'Recorded evidence criteria, for a named person' })
  @ProjectedResponse(PublicationRecordsPageDto)
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: PublicationRecordsQueryDto,
  ) {
    return this.records.list('EVIDENCE_CRITERIA', organizationId, query);
  }

  @Post('records')
  @UseGuards(AdmissionsIdempotencyKeyGuard)
  @DurableMutation('admissions.evidence_criteria.record.create')
  @Throttle(PUBLICATION_WRITE_LIMIT)
  @ApiOperation({ summary: "Record the caller's authored evidence criteria" })
  @ProjectedResponse(PublicationRecordDto, { created: true })
  record(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: RecordEvidenceCriteriaDto,
  ) {
    return this.authorship.record({
      ...dto,
      kind: 'EVIDENCE_CRITERIA',
      organization_id: organizationId,
    });
  }

  @Post('publications')
  @UseGuards(AdmissionsIdempotencyKeyGuard)
  @DurableMutation('admissions.evidence_criteria.version.publish')
  @Throttle(PUBLICATION_WRITE_LIMIT)
  @ApiOperation({ summary: 'Publish evidence criteria another person wrote' })
  @ProjectedResponse(PublishedPolicyVersionDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: PublishEvidenceCriteriaDto,
  ) {
    return this.publisher.publish(publicationActor(req), {
      ...dto,
      kind: 'EVIDENCE_CRITERIA',
      organization_id: organizationId,
    });
  }
}
