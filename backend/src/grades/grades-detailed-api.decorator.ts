import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { StudentGradesDetailedResponseDto } from './dto/student-grades-detailed-response.dto';

/** Swagger contract for GET grades/student/:studentId/detailed. */
export const ApiStudentGradesDetailed = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get detailed grades for a student' }),
    ApiParam({ name: 'studentId', format: 'uuid' }),
    ApiOkResponse({ type: StudentGradesDetailedResponseDto }),
    ApiBadRequestResponse({
      description:
        'Malformed studentId, termId, page or limit (mapped from a Prisma validation error)',
    }),
    ApiForbiddenResponse({
      description:
        'Tenant context or grade read roles missing, or the caller may not read this student',
    }),
    ApiNotFoundResponse({ description: 'Student not found in this tenant' }),
    ApiQuery({ name: 'termId', required: false, format: 'uuid' }),
    ApiQuery({ name: 'learnerOnly', required: false }),
    ApiQuery({ name: 'page', required: false }),
    ApiQuery({ name: 'limit', required: false, maximum: 100 }),
  );
