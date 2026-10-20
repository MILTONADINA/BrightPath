import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Operation = {
  security?: unknown[];
  responses?: Record<string, unknown>;
};

type Document = { paths: Record<string, Record<string, unknown>> };

const METHODS = ['delete', 'get', 'head', 'options', 'patch', 'post', 'put'];

const document = JSON.parse(
  readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'),
) as Document;

function operation(path: string, method: string): Operation {
  return document.paths[path][method] as Operation;
}

describe('OpenAPI: operations without a security requirement', () => {
  it('document neither 401 nor 403', () => {
    const offenders: string[] = [];
    for (const [path, item] of Object.entries(document.paths)) {
      for (const method of METHODS) {
        const op = item[method] as Operation | undefined;
        if (!op || op.security?.length) continue;
        const codes = Object.keys(op.responses ?? {}).filter(
          (code) => code === '401' || code === '403',
        );
        if (codes.length) {
          offenders.push(
            `${method.toUpperCase()} ${path} -> ${codes.join(',')}`,
          );
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('GET /onboarding/invitation/{token} is public and documents neither', () => {
    const op = operation('/api/v1/onboarding/invitation/{token}', 'get');
    expect(op.security?.length ?? 0).toBe(0);
    expect(op.responses).not.toHaveProperty('401');
    expect(op.responses).not.toHaveProperty('403');
  });

  it('authenticated onboarding invitation handlers still document 401 and 403', () => {
    for (const [path, method] of [
      ['/api/v1/onboarding/invitations', 'post'],
      ['/api/v1/onboarding/invitation/accept', 'post'],
    ]) {
      const op = operation(path, method);
      expect(op.security?.length).toBeGreaterThan(0);
      expect(op.responses).toHaveProperty('401');
      expect(op.responses).toHaveProperty('403');
    }
  });
});
