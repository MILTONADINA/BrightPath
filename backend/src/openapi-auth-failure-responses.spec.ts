import type { OpenAPIObject } from '@nestjs/swagger';
import { applyAuthFailureResponses } from './openapi-auth-failure-responses';

function documentWith(paths: OpenAPIObject['paths']): OpenAPIObject {
  return { openapi: '3.0.0', info: { title: 't', version: '1' }, paths };
}

describe('applyAuthFailureResponses', () => {
  it('adds 401 and 403 to operations with a security requirement', () => {
    const doc = applyAuthFailureResponses(
      documentWith({
        '/secure': {
          get: {
            security: [{ 'supabase-jwt': [] }],
            responses: { '200': { description: 'ok' } },
          },
        },
      }),
    );
    expect(doc.paths['/secure'].get?.responses).toEqual({
      '200': { description: 'ok' },
      '401': { description: 'Unauthorized' },
      '403': { description: 'Forbidden' },
    });
  });

  it('keeps a documented 403 and fills the missing 401', () => {
    const doc = applyAuthFailureResponses(
      documentWith({
        '/a': {
          post: {
            security: [{ 'supabase-jwt': [] }],
            responses: { '403': { description: 'Custom forbidden' } },
          },
        },
        '/b': { patch: { security: [{ 'supabase-jwt': [] }], responses: {} } },
      }),
    );
    expect(doc.paths['/a'].post?.responses['403']).toEqual({
      description: 'Custom forbidden',
    });
    expect(doc.paths['/a'].post?.responses['401']).toBeDefined();
    expect(doc.paths['/b'].patch?.responses['401']).toBeDefined();
  });

  it('leaves public operations untouched', () => {
    const doc = applyAuthFailureResponses(
      documentWith({
        '/public': {
          get: { responses: { '200': { description: 'ok' } } },
          delete: { security: [], responses: {} },
        },
      }),
    );
    expect(Object.keys(doc.paths['/public'].get?.responses ?? {})).toEqual([
      '200',
    ]);
    expect(doc.paths['/public'].delete?.responses).toEqual({});
  });
});
