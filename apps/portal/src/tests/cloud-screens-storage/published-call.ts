/** Which method and path pairs backend/openapi.json publishes. */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface PortalCall {
  method: 'get' | 'post' | 'delete';
  path: string;
}

const OPENAPI = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../../backend/openapi.json',
);

const spec = JSON.parse(readFileSync(OPENAPI, 'utf8')) as {
  paths: Record<string, Record<string, unknown>>;
};

/** A `{param}` segment of a published path matches exactly one segment. */
export function isPublished({ method, path }: PortalCall): boolean {
  const wanted = path.split('/');
  return Object.entries(spec.paths).some(([published, operations]) => {
    const segments = published.replace(/^\/api\/v1/, '').split('/');
    return (
      method in operations &&
      segments.length === wanted.length &&
      segments.every((segment, i) => segment.startsWith('{') || segment === wanted[i])
    );
  });
}
