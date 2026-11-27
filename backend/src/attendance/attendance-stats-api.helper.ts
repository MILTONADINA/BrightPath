import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

/**
 * Documentation for GET /attendance/stats/student/:studentId. The
 * INV-TENANCY-013 404 is declared beside the parent-link 403 and the success
 * response so the published surface stays in one reviewable place.
 */
export const ApiStudentAttendanceStats = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get attendance statistics for a specific student',
    }),
    ApiResponse({
      status: 403,
      description: 'Parent not linked to this student',
    }),
    ApiResponse({ status: 404, description: 'Attendance learner not found' }),
    ApiParam({ name: 'studentId', format: 'uuid' }),
    ApiResponse({
      status: 200,
      description:
        'Student attendance stats (present, absent, late counts and rates)',
    }),
  );
