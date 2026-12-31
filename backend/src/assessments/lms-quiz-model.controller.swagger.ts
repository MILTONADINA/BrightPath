import { applyDecorators } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import {
  LmsQuizPolicyVersionViewDto,
  LmsQuizViewDto,
} from './dto/lms-quiz-model-response.dto';

/** OpenAPI descriptions moved out of the controller (god-file limit). */
export const ApiCreatedDraftQuiz = () =>
  applyDecorators(
    ApiOperation({ summary: 'Create a draft quiz on exactly one anchor' }),
    ApiResponse({
      status: 201,
      type: LmsQuizViewDto,
      description: 'Draft quiz created; no attempt is allocated',
    }),
    ApiResponse({ status: 400, description: 'QUIZ_ANCHOR_INVALID' }),
  );

export const ApiOkBindQuizPolicy = () =>
  applyDecorators(
    ApiOperation({ summary: 'Bind an immutable policy version' }),
    ApiParam({ name: 'id', format: 'uuid' }),
    ApiResponse({
      status: 409,
      description:
        'LMS.ACCOMMODATION_POLICY.NOT_CONFIGURED: this school has no accommodation partition (LB-07 open)',
    }),
    ApiResponse({
      status: 404,
      description: 'accommodation_policy_ref is not a partition of this school',
    }),
    ApiOkResponse({ type: LmsQuizPolicyVersionViewDto }),
  );
