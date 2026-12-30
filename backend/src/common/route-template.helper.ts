/**
 * The matched Express route template (`/students/:id`), never the concrete
 * path. Express types `request.route` as any; this reads it as unknown.
 */
export function routeTemplateOf(request: {
  route?: unknown;
}): string | undefined {
  const route = request.route;
  return typeof route === 'object' &&
    route !== null &&
    'path' in route &&
    typeof route.path === 'string'
    ? route.path
    : undefined;
}
