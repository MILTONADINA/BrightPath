import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { AttendancePolicyPageDto } from './dto/attendance-commit-response.dto';

/**
 * Typed 200 response of `GET /attendance/policies` (INV-CONTRACT-023), kept
 * here so AttendancePolicyController stays under its 150-line cap.
 */
export function ApiAttendancePolicyPageOk() {
  return applyDecorators(
    ApiOkResponse({
      type: AttendancePolicyPageDto,
      description: 'Cursor page of policy versions',
    }),
  );
}
