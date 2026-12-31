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
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import { GradeAwaitingPublicationService } from './grade-awaiting-publication.service';
import {
  AcademicPublicationAwaitingPageDto,
  AcademicPublicationAwaitingQueryDto,
} from './dto/academic-publication-awaiting.dto';

/** The publisher's read of approved, unpublished versions (feature 01 FR-022). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ACADEMIC.CAPABILITY.NOT_GRANTED' })
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AcademicPublicationAwaitingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly awaiting: GradeAwaitingPublicationService,
  ) {}

  @Get('awaiting-publication')
  @SchoolCapability('BP-GRADE-PUBLISH-001')
  @ApiOperation({
    summary:
      'Approved, unpublished grade versions of the caller school (BP-GRADE-PUBLICATION-LIST-001)',
  })
  @ApiOkResponse({
    type: AcademicPublicationAwaitingPageDto,
    description: 'Keyset page, at most 100 rows',
  })
  async list(
    @Req() req: AcademicPublicationRequest,
    @Query() query: AcademicPublicationAwaitingQueryDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_AWAITING_PUBLICATION_READ,
    );
    return this.awaiting.list(actor, query);
  }
}
