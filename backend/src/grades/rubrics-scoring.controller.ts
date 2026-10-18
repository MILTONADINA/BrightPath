import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { RubricsScoringService } from './rubrics-scoring.service';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

/**
 * RubricsScoringController — per-criterion scoring of an assignment submission.
 * Split from RubricsController to keep both controllers under the 150-line
 * limit. Tenant is resolved from the JWT, and every FK is tenant-validated in
 * the service before the write (the Prisma DB role bypasses RLS).
 */
@ApiTags('Rubrics')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('rubrics/submissions')
@UseGuards(SupabaseGuard, RolesGuard)
export class RubricsScoringController {
  constructor(private readonly scoringService: RubricsScoringService) {}

  @Get(':submissionId/scores')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'List rubric scores for a submission' })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Rubric scores with criteria/level',
  })
  @ApiResponse({ status: 404, description: 'Submission not found' })
  listScores(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.scoringService.listScores(
      submissionId,
      requireActorId(req.user?.sub),
      req.userRoles ?? [],
    );
  }

  @Post(':submissionId/scores')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Save (upsert) a rubric-criterion score' })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Rubric score saved' })
  @ApiResponse({
    status: 404,
    description: 'Submission/criterion/level not found',
  })
  saveScore(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() dto: SaveRubricScoreDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.scoringService.saveScore(
      submissionId,
      dto,
      requireActorId(req.user?.sub),
      req.userRoles ?? [],
    );
  }

  @Get(':submissionId/calculate')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Sum the points awarded across a submission' })
  @ApiParam({ name: 'submissionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Total rubric score' })
  @ApiResponse({ status: 404, description: 'Submission not found' })
  calculate(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.scoringService.calculate(
      submissionId,
      requireActorId(req.user?.sub),
      req.userRoles ?? [],
    );
  }
}
