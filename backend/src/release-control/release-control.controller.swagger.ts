import { applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  ReleaseControlDisableResultDto,
  ReleaseControlReceiptDto,
  ReleaseControlReceiptPageDto,
} from './dto/release-control.dto';

/**
 * OpenAPI documentation of `ReleaseControlController` (Feature 39 FR-015),
 * composed per route so the controller stays under its cap. Each decorator
 * list is the one the route carried, in the same order.
 */
export function ApiAdmitOk(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary:
        'Validate and admit a signed release manifest (catalogue op release.control.admit)',
    }),
    ApiOkResponse({ type: ReleaseControlReceiptDto }),
    ApiConflictResponse({
      description: 'Intent reused with different content.',
    }),
  );
}

export function ApiActivateOk(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary:
        'Activate an admitted manifest (release.control.activate); fails closed without the TCB',
    }),
    ApiOkResponse({ type: ReleaseControlReceiptDto }),
  );
}

export function ApiRollbackOk(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary:
        'Re-activate a previous compatible manifest (release.control.rollback)',
    }),
    ApiOkResponse({ type: ReleaseControlReceiptDto }),
  );
}

export function ApiEmergencyDisableOk(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary:
        'Emergency disable (release.control.disable); pre-admitted local policy',
    }),
    ApiOkResponse({ type: ReleaseControlDisableResultDto }),
  );
}

export function ApiListReceiptsOk(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'List redacted release-control receipts (keyset, max 100)',
    }),
    ApiOkResponse({ type: ReleaseControlReceiptPageDto }),
  );
}
