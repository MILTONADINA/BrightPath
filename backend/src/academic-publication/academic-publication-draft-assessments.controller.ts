import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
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
  AcademicPublicationDraftAssessmentsPageDto,
  AcademicPublicationDraftAssessmentsQueryDto,
} from './dto/academic-publication-draft-assessments.dto';
import { readGradeDraftAssessments } from './grade-draft-assessments.helper';

/** The drafter's way into grade entry (feature 01, FR-023). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ACADEMIC.CAPABILITY.NOT_GRANTED' })
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AcademicPublicationDraftAssessmentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('draft-assessments')
  @SchoolCapability('BP-GRADE-DRAFT-001')
  @ApiOperation({
    summary:
      "The assessments of the drafter's own current assignments (FR-023; no learner data)",
  })
  @ApiOkResponse({ type: AcademicPublicationDraftAssessmentsPageDto })
  @ProjectResponseOnto(AcademicPublicationDraftAssessmentsPageDto)
  async listDraftAssessments(
    @Req() req: AcademicPublicationRequest,
    @Query() query: AcademicPublicationDraftAssessmentsQueryDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_DRAFT_ASSESSMENTS_READ,
    );
    return readGradeDraftAssessments(this.prisma, actor, query);
  }
}
