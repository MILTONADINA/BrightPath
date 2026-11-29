import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACADEMIC_PUBLICATION_STAFF_ROLES,
  ACADEMIC_PUBLICATION_THROTTLES,
} from './academic-publication-access';
import {
  admitAcademicOperation,
  type AcademicPublicationRequest,
} from './academic-publication-actor.helper';
import { GradeAppealService } from './grade-appeal.service';
import {
  AcademicPublicationFileAppealDto,
  AcademicPublicationResolveAppealDto,
} from './dto/academic-publication-grade-appeal.dto';
import { AcademicPublicationAppealViewDto } from './dto/academic-publication-grade-response.dto';

/** File and resolve grade appeals (BP-GRADE-APPEAL-001; only with a signed appeal stage). */
@ApiTags('Academic Publication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'ACADEMIC.CAPABILITY.NOT_GRANTED or GRADE.STAGE.DISABLED',
})
@Controller('academic-publication/grades')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...ACADEMIC_PUBLICATION_STAFF_ROLES)
export class AcademicPublicationAppealsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly appeals: GradeAppealService,
  ) {}

  @Post(':versionId/appeals')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.appeal)
  @ApiOperation({
    summary: 'File one appeal against the current published grade',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationAppealViewDto,
    description: 'Filed appeal (the grade is unchanged)',
  })
  @ApiResponse({
    status: 422,
    description:
      'GRADE.APPEAL.DEADLINE_PASSED or GRADE.APPEAL.EVIDENCE_INSUFFICIENT',
  })
  async file(
    @Req() req: AcademicPublicationRequest,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: AcademicPublicationFileAppealDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_APPEAL_FILE,
    );
    return this.appeals.file(actor, versionId, dto);
  }

  @Post('appeals/:appealId/resolution')
  @Throttle(ACADEMIC_PUBLICATION_THROTTLES.lifecycle)
  @ApiOperation({
    summary:
      'Confirm, remand or correct an appeal with reason and next-path notice',
  })
  @ApiResponse({
    status: 201,
    type: AcademicPublicationAppealViewDto,
    description: 'Decided appeal; a correction is a linked new version',
  })
  @ApiResponse({ status: 403, description: 'GRADE.REVIEW.CONFLICT' })
  @ApiResponse({ status: 409, description: 'GRADE.REVIEW.DUPLICATE' })
  async resolve(
    @Req() req: AcademicPublicationRequest,
    @Param('appealId', ParseUUIDPipe) appealId: string,
    @Body() dto: AcademicPublicationResolveAppealDto,
  ) {
    const actor = await admitAcademicOperation(
      this.prisma,
      req,
      OPS.GRADE_APPEAL_RESOLVE,
    );
    return this.appeals.resolve(actor, appealId, dto);
  }
}
