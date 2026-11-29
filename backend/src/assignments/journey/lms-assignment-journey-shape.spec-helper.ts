import type { Type } from '@nestjs/common';
import { responseShapeMismatches } from '../../common/testing/response-shape.spec-helper';

/**
 * INV-CONTRACT-023 test support for the journey routes that publish two typed
 * success statuses (a new effect answers 201, an intent replay 200 with the
 * same body). The shared `routeResponseMismatches` requires exactly one typed
 * 2xx, so this reads the DTO published for one named status and compares the
 * value with it through the shared `responseShapeMismatches`.
 */
export function statusResponseMismatches(
  controller: Type<unknown>,
  handler: string,
  status: 200 | 201,
  value: unknown,
): string[] {
  const method: unknown = (controller.prototype as Record<string, unknown>)[
    handler
  ];
  const responses = (
    typeof method === 'function'
      ? Reflect.getMetadata('swagger/apiResponse', method)
      : undefined
  ) as Record<string, { type?: unknown }> | undefined;
  const type = responses?.[String(status)]?.type;
  if (typeof type !== 'function') {
    throw new Error(
      `${controller.name}.${handler} publishes no typed ${status} response`,
    );
  }
  return responseShapeMismatches(type as Type<unknown>, value);
}
