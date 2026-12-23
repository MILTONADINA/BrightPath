/** PREFLIGHT G3.3 (INV-TENANCY-099): the pre-school sign-up ceremony rows. */
import { SIGNUP_PERSON_BFF_RUNTIME } from '../../signup-integration/signup-person-bff.runtime';
import { SignupPersonBffController } from '../../signup-integration/signup-person-bff.controller';
import {
  fromModule,
  outcome,
  requireHandler,
  sessionRequest,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** What each ceremony handler reaches when it serves a request. */
const EFFECT: Readonly<Record<string, string>> = {
  bootstrap: 'create',
  resume: 'resume',
  register: 'register',
  confirm: 'confirm',
  school: 'open',
};

/**
 * @Public pre-school ceremony: no principal, tenant or grant exists to scope.
 * Without a verified practice runtime the handler serves nothing; with one it
 * refuses a request carrying an existing session's authorization, so no
 * school's authority can drive it. The same request without it serves, so the
 * refusal is that header's. The release refusal over HTTP is
 * signup-release-refusal.spec.ts.
 */
export const proveSignupCeremony: Prover = async (route) => {
  requireHandler(
    route,
    SignupPersonBffController,
    'bootstrap',
    'resume',
    'register',
    'confirm',
    'school',
  );
  const name = route.handler.name;
  const reached: string[] = [];
  const effect = <T>(label: string, result: T) => {
    reached.push(label);
    return Promise.resolve(result);
  };
  const later = new Date('2030-01-01T00:00:00.000Z');
  const runtime = {
    admission: { assertPractice: () => undefined },
    bff: {
      policy: {
        // Bootstrap starts with no custody; every later step holds one.
        sessionHandle: () => (name === 'bootstrap' ? null : 'held-handle'),
        assertRequest: () => undefined,
        assertAnonymousUnsafe: () => undefined,
        sessionCookie: () => 'cookie',
        csrfToken: () => 'csrf',
      },
    },
    service: {
      sessions: {
        create: () =>
          effect('create', { handle: 'h', session: { expires_at: later } }),
      },
      resume: () => effect('resume', { stage: 'register' }),
      register: () => effect('register', { stage: 'confirm' }),
      confirm: () => effect('confirm', { stage: 'school' }),
    },
    openSchool: {
      open: () =>
        effect('open', {
          handle: 'h',
          absoluteExpiresAt: later,
          result: { trialEndsAt: later.toISOString() },
        }),
    },
  };
  const controllerWith = (value: object | null) =>
    fromModule(SignupPersonBffController, {}, [
      { provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: value },
    ]);
  const serving = await controllerWith(runtime);
  const idle = await controllerWith(null);
  const response = { set: () => undefined, setHeader: () => undefined };
  const call = (
    controller: SignupPersonBffController,
    headers: Record<string, string> = {},
  ) => {
    const request = {
      ...sessionRequest(route, { headers }),
      user: undefined,
      ip: '198.51.100.7',
      is: () => 'application/json',
    };
    const dto = { code: '000000', password: 'x'.repeat(12) };
    return outcome(() => {
      if (name === 'bootstrap')
        return controller.bootstrap(request as never, response as never);
      if (name === 'resume')
        return controller.resume(request as never, response as never);
      if (name === 'school')
        return controller.school(
          dto as never,
          'intent-1',
          request as never,
          response as never,
        );
      if (name === 'register')
        return controller.register(
          dto as never,
          request as never,
          response as never,
        );
      return controller.confirm(
        dto as never,
        request as never,
        response as never,
      );
    });
  };
  const withoutRuntime = await call(idle);
  const withASchoolSession = await call(serving, {
    authorization: 'Bearer of-an-existing-school-session',
  });
  const reachedByRefusals = reached.join();
  const positive = await call(serving);
  return {
    actual: {
      withoutRuntime,
      withASchoolSession,
      reachedByRefusals,
      positive,
      reachedByPositive: reached.join(),
    },
    expected: {
      withoutRuntime: '404',
      withASchoolSession: '403',
      reachedByRefusals: '',
      positive: 'ADMIT',
      reachedByPositive: EFFECT[name],
    },
  };
};
