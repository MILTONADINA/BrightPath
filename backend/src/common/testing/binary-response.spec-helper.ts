import type { Type } from '@nestjs/common';

/**
 * INV-CONTRACT-023 test support for routes whose success body is bytes, not
 * JSON: what the handler publishes for one success status (its produced media
 * types and the response schema), so a spec can bind the published media type
 * to the Content-Type the handler really sends and prove the schema is a
 * binary string (the form `scripts/check-openapi-response-schemas.mjs`
 * accepts as concrete).
 */
export interface PublishedBinarySuccess {
  produces: string[];
  schema: unknown;
  /** True only for `{ type: 'string', format: 'binary' }`. */
  binary: boolean;
}

export function publishedBinarySuccess(
  controller: Type<unknown>,
  handler: string,
  status = 200,
): PublishedBinarySuccess {
  const method: unknown = (controller.prototype as Record<string, unknown>)[
    handler
  ];
  if (typeof method !== 'function') {
    throw new Error(`${controller.name}.${handler} is not a handler`);
  }
  const responses = (Reflect.getMetadata('swagger/apiResponse', method) ??
    {}) as Record<string, { schema?: { type?: unknown; format?: unknown } }>;
  const produces = (Reflect.getMetadata('swagger/apiProduces', method) ??
    []) as string[];
  const schema = responses[String(status)]?.schema;
  return {
    produces,
    schema,
    binary: schema?.type === 'string' && schema?.format === 'binary',
  };
}
