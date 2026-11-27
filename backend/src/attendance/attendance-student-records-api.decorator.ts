import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

/**
 * Documentation for GET /attendance/student/:studentId/records. Declaring the
 * INV-TENANCY-013 404 makes Swagger drop its implicit 200, so the success
 * response is declared here explicitly to keep it published.
 */
export const ApiStudentAttendanceRecords = () =>
  applyDecorators(
    ApiOperation({
      summary: "A student's attendance records over a date range",
    }),
    ApiResponse({
      status: 200,
      description: "A page of the student's daily attendance marks",
    }),
    ApiResponse({ status: 404, description: 'Attendance learner not found' }),
  );
