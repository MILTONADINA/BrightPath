import { request, type Request } from 'express';

/**
 * Express request prototype plus explicit test inputs. Deliberately permits
 * malformed authentication data so boundary tests can exercise missing claims.
 */
export function requestFixture(fields: Record<string, unknown> = {}): Request {
  const req = Object.create(request) as Request;
  return Object.assign(req, fields);
}

export type AuthenticatedRequestFixture = Request & {
  user: { sub: string; userId: string };
};

/** Same malformed-input facility for handlers with a required user interface. */
export function authenticatedRequestFixture(
  fields: Record<string, unknown>,
): AuthenticatedRequestFixture {
  const req = Object.assign(requestFixture(), {
    user: { sub: '', userId: '' },
  });
  // Delete the required property deliberately: these tests exercise malformed
  // runtime inputs, including the complete absence of the user object.
  Reflect.deleteProperty(req, 'user');
  return Object.assign(req, fields);
}
