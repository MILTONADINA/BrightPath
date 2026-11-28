import { HttpCode, HttpStatus, Post, applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { CommEmergencyStepResponseDto } from '../dto/comm-emergency.dto';

/** One step route: 200 with the step projection. */
export function EmergencyStep(path: string, summary: string) {
  return applyDecorators(
    Post(path),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary }),
    ApiOkResponse({ type: CommEmergencyStepResponseDto }),
    ApiConflictResponse({ description: 'Step not allowed in this state' }),
  );
}

/** Controller-level response descriptions, unchanged. */
export const FORBIDDEN = {
  description: 'Capability not granted, or actor not allowed',
};
export const NOT_FOUND = {
  description: 'RELEASE.OPERATION.DISABLED, or incident unavailable',
};
export const UNPROCESSABLE = {
  description: 'Template claim or required reference refused',
};
