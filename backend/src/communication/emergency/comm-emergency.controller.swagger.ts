import { HttpCode, HttpStatus, applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { CommEmergencyStepResponseDto } from '../dto/comm-emergency.dto';

/**
 * One step route's response contract: 200 with the step projection. The
 * `@Post(path)` stays on the handler itself: the operation catalogue scanner
 * (scripts/generate-operation-catalogue.mjs) reads route decorators statically,
 * so a verb hidden inside this composite left all six step routes out of
 * backend/operation-catalogue.json (found by scripts/verify-build-catalogue.js).
 * The name follows the `Api…Ok…` composite convention so the feature 53 FR-001
 * route scan (src/common/testing/controller-route-scan.ts) reads the declared
 * 200 schema; the handler also binds `@ProjectResponseOnto` (FR-006) so the
 * wire body is exactly CommEmergencyStepResponseDto's keys.
 */
export function ApiEmergencyStepOk(summary: string) {
  return applyDecorators(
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
