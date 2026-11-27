import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { GradeRevisionResponseDto } from './dto/grade-revision-response.dto';

/** Swagger 201 contract for POST grades/:id/revisions, plus its 400/404/409. */
export const ApiGradeRevisionRequested = () =>
  applyDecorators(
    ApiCreatedResponse({
      description: 'Revision recorded as PENDING',
      type: GradeRevisionResponseDto,
    }),
    ApiBadRequestResponse({
      description: 'Malformed id or body, or an empty reason',
    }),
    ApiNotFoundResponse({ description: 'Grade not found in this tenant' }),
    ApiConflictResponse({
      description:
        'Grade is not published, a revision is already pending, or the client key was used for a different request',
    }),
  );

/** Swagger 200 contract for GET grades/:id/revisions (newest first), plus 400/404. */
export const ApiGradeRevisionsListed = () =>
  applyDecorators(
    ApiOkResponse({
      description: 'Grade revisions, newest first',
      type: [GradeRevisionResponseDto],
    }),
    ApiBadRequestResponse({
      description: 'Malformed id or limit (limit must be 1 to 100)',
    }),
    ApiNotFoundResponse({ description: 'Grade not found in this tenant' }),
  );

/** Swagger 200 contract for POST grades/:id/revisions/:revisionId/decision, plus its 400/404/409. */
export const ApiGradeRevisionDecided = () =>
  applyDecorators(
    ApiOkResponse({
      description: 'Revision decided (APPROVED or REJECTED)',
      type: GradeRevisionResponseDto,
    }),
    ApiBadRequestResponse({ description: 'Malformed id or decision' }),
    ApiNotFoundResponse({
      description: 'Grade or revision not found in this tenant',
    }),
    ApiConflictResponse({
      description:
        'Revision already decided, grade changed since the request, or no corrected value to apply',
    }),
  );
