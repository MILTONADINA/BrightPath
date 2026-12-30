/** Test-only: read Nest route and capability metadata from a controller method. */
export function routeOf(controller: { prototype: object }, method: string) {
  const handler = (controller.prototype as Record<string, unknown>)[
    method
  ] as object;
  return {
    path: Reflect.getMetadata('path', handler) as string,
    method: Reflect.getMetadata('method', handler) as number,
    capabilities: Reflect.getMetadata(
      'alumni-event:capabilities',
      handler,
    ) as string[],
  };
}
