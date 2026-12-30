import {
  ApiSchoolScopeResponses,
  ApiStudentScopeResponses,
} from './api-student-scope-responses.decorator';

type Responses = Record<string, { description?: string }>;

/** The OpenAPI responses a decorator publishes on a route handler. */
function publishedResponses(decorator: MethodDecorator): Responses {
  class Probe {
    handler() {
      return undefined;
    }
  }
  const descriptor = Object.getOwnPropertyDescriptor(
    Probe.prototype,
    'handler',
  ) as PropertyDescriptor;
  decorator(Probe.prototype, 'handler', descriptor);
  return Reflect.getMetadata(
    'swagger/apiResponse',
    descriptor.value,
  ) as Responses;
}

describe('school scope response decorators', () => {
  it('publishes a 200 when the route passes its own success description', () => {
    const responses = publishedResponses(
      ApiSchoolScopeResponses('Invoice', 'Invoice read'),
    );
    expect(responses['200']?.description).toBe('Invoice read');
    expect(Object.keys(responses).sort()).toEqual([
      '200',
      '400',
      '401',
      '403',
      '404',
    ]);
    expect(responses['404']?.description).toBe(
      'Invoice not found in the caller scope',
    );
  });

  it('publishes no 200 of its own when the route passes none', () => {
    const responses = publishedResponses(ApiStudentScopeResponses());
    expect(responses).not.toHaveProperty('200');
    expect(responses['404']?.description).toBe(
      'Student not found in the caller scope',
    );
  });
});
