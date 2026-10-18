import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

/**
 * Error responses of the assessment delete routes beyond auth/not-found:
 * the delete guard (400 when grades exist, 409 on a concurrent grade write)
 * and the soft-delete migration gate (503 until the migration is applied).
 */
export const ApiAssessmentUnavailable = () =>
  ApiResponse({
    status: 503,
    description:
      'Service unavailable - assessment soft-delete migration pending',
  });

export const ApiAssessmentDeleteErrors = () =>
  applyDecorators(
    ApiResponse({
      status: 200,
      description: 'Assessment deleted successfully',
    }),
    ApiResponse({
      status: 400,
      description: 'Bad request - assessment already has grades',
    }),
    ApiResponse({
      status: 409,
      description: 'Conflict - grades were recorded while deleting',
    }),
    ApiAssessmentUnavailable(),
  );
