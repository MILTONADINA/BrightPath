import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { StudentGradesDetailedResponseDto } from './dto/student-grades-detailed-response.dto';

/**
 * Swagger contract for GET grades/student/:studentId/detailed. The query keys
 * are published from StudentGradesDetailedQueryDto, the type the handler binds,
 * so the documented keys and the validated whitelist cannot drift apart.
 */
export const ApiStudentGradesDetailed = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get detailed grades for a student' }),
    ApiParam({ name: 'studentId', format: 'uuid' }),
    ApiOkResponse({ type: StudentGradesDetailedResponseDto }),
    ApiBadRequestResponse({
      description:
        'Invalid or unknown query key (termId, learnerOnly, page, limit 1-100), or a malformed studentId',
    }),
    ApiForbiddenResponse({
      description:
        'Tenant context or grade read roles missing, or the caller may not read this student',
    }),
    ApiNotFoundResponse({ description: 'Student not found in this tenant' }),
  );
