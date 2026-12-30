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
  PublishOfferTermsDto,
  RecordOfferTermsDto,
} from './dto/offer-terms.dto';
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

/** J118, feature 04 FR-026: a school's own offer terms. */
@ApiTags('Admissions policy set-up')
@ApiBearerAuth('supabase-jwt')
@Controller('admissions/schools/:organizationId/offer-terms')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class OfferTermsPublicationController {
  constructor(
    private readonly records: AdmissionsPublicationRecordsService,
    private readonly authorship: AdmissionsPublicationAuthorshipService,
    private readonly publisher: AdmissionsPolicyPublicationService,
  ) {}

  @Get('records')
  @ApiOperation({ summary: 'Recorded offer terms, for a named person' })
  @ProjectedResponse(PublicationRecordsPageDto)
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: PublicationRecordsQueryDto,
  ) {
    return this.records.list('OFFER_TERMS', organizationId, query);
  }

  @Post('records')
  @UseGuards(AdmissionsIdempotencyKeyGuard)
  @DurableMutation('admissions.offer_terms.record.create')
  @Throttle(PUBLICATION_WRITE_LIMIT)
  @ApiOperation({ summary: "Record the caller's authored offer terms" })
  @ProjectedResponse(PublicationRecordDto, { created: true })
  record(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: RecordOfferTermsDto,
  ) {
    return this.authorship.record({
      ...dto,
      kind: 'OFFER_TERMS',
      organization_id: organizationId,
    });
  }

  @Post('publications')
  @UseGuards(AdmissionsIdempotencyKeyGuard)
  @DurableMutation('admissions.offer_terms.version.publish')
  @Throttle(PUBLICATION_WRITE_LIMIT)
  @ApiOperation({ summary: 'Publish offer terms another person wrote' })
  @ProjectedResponse(PublishedPolicyVersionDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: PublishOfferTermsDto,
  ) {
    return this.publisher.publish(publicationActor(req), {
      ...dto,
      kind: 'OFFER_TERMS',
      organization_id: organizationId,
    });
  }
}
