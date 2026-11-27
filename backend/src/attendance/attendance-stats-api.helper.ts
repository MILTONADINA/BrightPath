import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

/**
 * Documentation for GET /attendance/stats/student/:studentId. The
 * INV-TENANCY-013 404 is declared beside the parent-link 403. The success
 * response stays on the controller method, where the FR-001 response-schema
 * guard reads it.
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
  );
