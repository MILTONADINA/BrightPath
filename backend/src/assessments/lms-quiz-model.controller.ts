import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from '../lms/lms-access-roles';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import { LmsQuizQuestionsService } from './lms-quiz-questions.service';
import {
  LmsQuizCreateDto,
  LmsQuizPolicyBindDto,
  LmsQuizQuestionCreateDto,
  LmsQuizReorderDto,
  LmsQuizUpdateDto,
} from './dto/lms-quiz-model.dto';
import {
  LmsQuizPolicyVersionViewDto,
  LmsQuizQuestionAuthorViewDto,
  LmsQuizReorderResultDto,
  LmsQuizViewDto,
} from './dto/lms-quiz-model-response.dto';
import { AdmitsStaffByGrant } from '../auth/role-grants/staff-grant-route';
import { quizAnchorSchool, quizSchool } from '../lms/lms-staff-route-schools';

/** Provisional authoring limit (spec: 60/min per principal, LB-34 recalibrates). */
const AUTHORING_LIMIT = { long: { limit: 60, ttl: 60000 } };

/**
 * BPB-LMS-QUIZ-MODEL authoring routes (FR-001..FR-003, FR-006). @Roles is only
 * route admission: the quiz-authoring capability, the current teaching
 * assignment and the anchor school decide in the service. Release admission
 * (ReleaseAdmissionGuard, global) keeps every route disabled until a profile
 * lists it.
 */
@ApiTags('LMS Quizzes')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/quizzes')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
export class LmsQuizModelController {
  constructor(
    private readonly authoring: LmsQuizAuthoringService,
    private readonly questions: LmsQuizQuestionsService,
  ) {}

  @AdmitsStaffByGrant(quizAnchorSchool)
  @Post()
  @Throttle(AUTHORING_LIMIT)
  @ApiOperation({ summary: 'Create a draft quiz on exactly one anchor' })
  @ApiResponse({
    status: 201,
    type: LmsQuizViewDto,
    description: 'Draft quiz created; no attempt is allocated',
  })
  @ApiResponse({ status: 400, description: 'QUIZ_ANCHOR_INVALID' })
  create(@Body() dto: LmsQuizCreateDto, @Req() req: RoleScopedRequest) {
    return this.authoring.create(req.user.sub, dto);
  }

  @AdmitsStaffByGrant(quizSchool)
  @Patch(':id')
  @Throttle(AUTHORING_LIMIT)
  @ApiOperation({ summary: 'Edit a draft quiz (compare-and-set)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 409,
    description: 'QUIZ_NOT_DRAFT or concurrent edit',
  })
  @ApiResponse({ status: 200, type: LmsQuizViewDto, description: 'OK' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizUpdateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.authoring.update(req.user.sub, id, dto);
  }

  @AdmitsStaffByGrant(quizSchool)
  @Put(':id/policies')
  @Throttle(AUTHORING_LIMIT)
  @ApiOperation({ summary: 'Bind an immutable policy version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 409,
    description:
      'LMS.ACCOMMODATION_POLICY.NOT_CONFIGURED: this school has no accommodation partition (LB-07 open)',
  })
  @ApiResponse({
    status: 404,
    description: 'accommodation_policy_ref is not a partition of this school',
  })
  @ApiOkResponse({ type: LmsQuizPolicyVersionViewDto })
  bindPolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizPolicyBindDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsQuizPolicyVersionViewDto> {
    return this.authoring.bindPolicy(req.user.sub, id, dto);
  }

  @AdmitsStaffByGrant(quizSchool)
  @Post(':id/questions')
  @Throttle(AUTHORING_LIMIT)
  @ApiOperation({ summary: 'Add a typed question with exact points' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 422,
    description: 'QUESTION_SCHEMA_INVALID or QUESTION_POINTS_MISMATCH',
  })
  @ApiResponse({
    status: 201,
    type: LmsQuizQuestionAuthorViewDto,
    description: 'Created',
  })
  addQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizQuestionCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.questions.addQuestion(req.user.sub, id, dto);
  }

  @AdmitsStaffByGrant(quizSchool)
  @Put(':id/questions/order')
  @Throttle(AUTHORING_LIMIT)
  @ApiOperation({
    summary: 'Reorder questions; after publication this creates a new version',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsQuizReorderResultDto })
  reorder(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsQuizReorderDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsQuizReorderResultDto> {
    return this.questions.reorder(req.user.sub, id, dto);
  }
}
