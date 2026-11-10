import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiSchoolScopeNotFound } from '../common/decorators/api-student-scope-responses.decorator';
import { requireActorId } from '../common/require-actor-id';
import { CreateLearnerOnboardingBatchDto } from './dto/learner-batch.dto';
import { LearnerOnboardingBatchResponseDto } from './dto/learner-batch-response.dto';
import { StudentsLearnerBatchService } from './students-learner-batch.service';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsLearnerBatchController {
  constructor(private readonly service: StudentsLearnerBatchService) {}

  @Post('learner-onboarding-batch')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Onboard up to 1,500 existing learners (learner record only), with one outcome per item; restart by resending the same intent ids',
  })
  @ApiBody({ type: CreateLearnerOnboardingBatchDto })
  @ApiResponse({
    status: 201,
    type: LearnerOnboardingBatchResponseDto,
    description:
      'Batch processed. Each learner is created, already_recorded (replayed intent) or refused with a reason; created and recorded learners carry an audit row',
  })
  @ApiResponse({
    status: 400,
    description:
      'A row failed validation or repeats an intent or admission number; nothing was written. Body lists errors by row index',
  })
  @ApiSchoolScopeNotFound('Caller school')
  create(@Body() dto: CreateLearnerOnboardingBatchDto, @Req() req: Request) {
    return this.service.create(dto, requireActorId(req.user?.sub));
  }
}
