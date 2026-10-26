import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Operation = {
  parameters?: Array<{
    in: string;
    name: string;
    schema?: { format?: string };
  }>;
  responses?: Record<string, unknown>;
};
type Document = { paths: Record<string, Record<string, unknown>> };

const METHODS = ['delete', 'get', 'patch', 'post', 'put'];

/** The launch upload/attachment surface (INV-STORAGE-006). */
const LAUNCH_PATHS =
  /^\/api\/v1\/(files|documents|course-materials|lms\/materials|assignments\/(files|submissions\/files|\{assignmentId\}\/files|submissions\/\{submissionId\}\/files))(\/|$)/;

const document = JSON.parse(
  readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'),
) as Document;

describe('OpenAPI: launch operations that validate a path id', () => {
  const operations = Object.entries(document.paths)
    .filter(([path]) => LAUNCH_PATHS.test(path))
    .flatMap(([path, item]) =>
      METHODS.filter((method) => item[method]).map(
        (method) => [method, path, item[method] as Operation] as const,
      ),
    )
    .filter(([, , op]) => (op.parameters ?? []).some((p) => p.in === 'path'));

  it('covers the delete, get and attach routes', () => {
    expect(operations.length).toBeGreaterThanOrEqual(10);
    const keys = operations.map(([m, p]) => `${m} ${p}`);
    expect(keys).toEqual(
      expect.arrayContaining([
        'delete /api/v1/files/{id}',
        'get /api/v1/files/{id}',
        'delete /api/v1/documents/{id}',
        'delete /api/v1/course-materials/{id}',
      ]),
    );
  });

  it('publishes format uuid for every path id', () => {
    const offenders = operations.flatMap(([method, path, op]) =>
      (op.parameters ?? [])
        .filter((p) => p.in === 'path' && p.schema?.format !== 'uuid')
        .map((p) => `${method} ${path} ${p.name}`),
    );
    expect(offenders).toEqual([]);
  });

  it('publishes the 400 a malformed id is refused with', () => {
    const offenders = operations
      .filter(([, , op]) => !op.responses || !('400' in op.responses))
      .map(([method, path]) => `${method} ${path}`);
    expect(offenders).toEqual([]);
  });
});
