import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { LmsDiscussionTransitionViewDto } from './dto/lms-discussion-response.dto';

/**
 * OpenAPI 201 of a feature 67 discussion transition route: the recorded (or
 * replayed) transition as `lmsTransitionView` builds it. One composite keeps
 * the discussion controllers under their 150-line cap.
 */
export function ApiDiscussionTransitionCreated(description: string) {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: LmsDiscussionTransitionViewDto,
      description,
    }),
  );
}
