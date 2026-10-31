import { request, type Request } from 'express';
import { type AppRole } from '../../src/auth/app-roles';

type FixtureRequest = Request & { authorizedRoles?: AppRole[] };
type RequestFixture = Partial<Omit<FixtureRequest, 'user'>> & {
  user?: Partial<Express.User>;
};

/** Inherit Express's complete request interface, with isolated fixture reads. */
export function transportRequest(value: RequestFixture = {}): FixtureRequest {
  const user = value.user
    ? { sub: 'user-1', userId: value.user.sub ?? 'user-1', ...value.user }
    : undefined;
  return new Proxy(request, {
    get(target, key, receiver): unknown {
      if (key === 'user') return user;
      return Object.hasOwn(value, key)
        ? Reflect.get(value, key)
        : Reflect.get(target, key, receiver);
    },
  });
}
