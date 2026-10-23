import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { OpenAPIObject } from '@nestjs/swagger';
import {
  SERVICE_UNAVAILABLE_DESCRIPTION,
  applyGlobalServiceUnavailable,
} from './openapi-service-unavailable';

const METHODS = ['get', 'put', 'post', 'delete', 'patch'] as const;

describe('applyGlobalServiceUnavailable', () => {
  it('adds 503 to operations that reach the gate without documenting it', () => {
    const document = {
      openapi: '3.0.0',
      info: { title: 't', version: '1' },
      paths: {
        '/api/v1/teacher/stats': {
          get: { responses: { '200': { description: 'ok' } } },
        },
        '/api/v1/other': {
          post: {
            responses: { '503': { description: 'custom' } },
          },
        },
      },
    } as OpenAPIObject;

    applyGlobalServiceUnavailable(document);

    expect(
      document.paths['/api/v1/teacher/stats'].get?.responses['503'],
    ).toEqual({ description: SERVICE_UNAVAILABLE_DESCRIPTION });
    expect(document.paths['/api/v1/other'].post?.responses['503']).toEqual({
      description: 'custom',
    });
  });
});

describe('committed openapi.json', () => {
  const document: OpenAPIObject = JSON.parse(
    readFileSync(join(__dirname, '..', 'openapi.json'), 'utf8'),
  );

  it.each([
    ['/api/v1/grades/teacher/{teacherId}/assessment-stats'],
    ['/api/v1/grades/teacher/{teacherId}/class-performance'],
    ['/api/v1/teacher/stats'],
  ])('documents 503 on GET %s', (path) => {
    expect(document.paths[path].get?.responses['503']).toBeDefined();
  });

  it('documents 503 on every operation', () => {
    const missing: string[] = [];
    for (const [path, item] of Object.entries(document.paths)) {
      for (const method of METHODS) {
        const operation = item[method];
        if (operation && !('503' in operation.responses)) {
          missing.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
