import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import {
  AcademicPublicationAwaitingPageDto,
  AcademicPublicationAwaitingQueryDto,
} from './dto/academic-publication-awaiting.dto';
import { readGradesAwaitingPublication } from './grade-awaiting-publication.helper';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';
import {
  AcademicPublicationReviewQueuePageDto,
  AcademicPublicationReviewQueueQueryDto,
} from './dto/academic-publication-review-queue.dto';
import {
  AcademicPublicationHistoryQueryDto,
  AcademicPublicationPublishedQueryDto,
} from './dto/academic-publication-grade-read.dto';
import {
  AcademicPublicationHistoryPageDto,
  AcademicPublicationPublishedPageDto,
} from './dto/academic-publication-grade-response.dto';

/** Staff reads of the published projection and authorized history (feature 01). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ACADEMIC.CAPABILITY.NOT_GRANTED' })
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard)
export class AcademicPublicationReadsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: GradePublishedReadService,
    private readonly reviewQueue: GradeReviewQueueService,
  ) {}

  @Get('review-queue')
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-GRADE-APPROVE-001')
  @ApiOperation({
    summary:
      'Grade versions routed to reviewers for one assessment (staff only; no drafts, no rank fields)',
  })
  @ApiOkResponse({ type: AcademicPublicationReviewQueuePageDto })
  async listReviewQueue(
    @Req() req: AcademicPublicationRequest,
    @Query() query: AcademicPublicationReviewQueueQueryDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_REVIEW_QUEUE_READ,
    );
    return this.reviewQueue.list(actor, query);
  }

  @Get('awaiting-publication')
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-GRADE-PUBLISH-001')
  @ApiOperation({
    summary:
      'Approved, unpublished versions of one assessment for the publisher (FR-020; no history, no reviewer notes)',
  })
  @ApiOkResponse({ type: AcademicPublicationAwaitingPageDto })
  @ProjectResponseOnto(AcademicPublicationAwaitingPageDto)
  async listAwaitingPublication(
    @Req() req: AcademicPublicationRequest,
    @Query() query: AcademicPublicationAwaitingQueryDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_AWAITING_PUBLICATION_READ,
    );
    return readGradesAwaitingPublication(this.prisma, actor, query);
  }

  @Get('published')
  @ApiOperation({
    summary:
      'Current published projection for one assessment (staff only; no rank fields)',
  })
  @ApiResponse({
    status: 200,
    type: AcademicPublicationPublishedPageDto,
    description: 'Keyset page, at most 100 rows',
  })
  async listPublished(
    @Req() req: AcademicPublicationRequest,
    @Query() query: AcademicPublicationPublishedQueryDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_PUBLISHED_READ,
    );
    return this.reads.listPublished(actor, query);
  }

  @Get('history/:learnerId')
  @ApiOperation({ summary: 'Authorized version history of one learner grade' })
  @ApiResponse({
    status: 200,
    type: AcademicPublicationHistoryPageDto,
    description: 'Keyset page, newest first, at most 100 rows',
  })
  async history(
    @Req() req: AcademicPublicationRequest,
    @Param('learnerId', ParseUUIDPipe) learnerId: string,
    @Query() query: AcademicPublicationHistoryQueryDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_HISTORY_READ,
    );
    return this.reads.history(actor, learnerId, query);
  }
}
