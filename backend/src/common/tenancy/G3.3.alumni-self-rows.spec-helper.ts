/**
 * INV-TENANCY-099: the alumnus self-service rows (J181, J182). The subject
 * surface is closed in the shipped build, so these rows prove only refusal:
 * every caller, also one bound to an alumnus by a test login port, answers
 * not-found before any lookup or read. NOT admitting cases; the school
 * predicates behind the switch are not proven here.
 */
import { AlumniSelfConsentController } from '../../alumni/alumni-self-consent.controller';
import { AlumniSelfConsentService } from '../../alumni/alumni-self-consent.service';
import { AlumniSelfVisibilityController } from '../../alumni/alumni-self-visibility.controller';
import { AlumniSelfVisibilityService } from '../../alumni/alumni-self-visibility.service';
import {
  IMPERSONATED,
  NAMES_SIBLING,
  outcome,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import { TENANT_B } from '../../tenancy-lifecycle/testing/two-tenant.fixture';

export const proveAlumniSelf: Prover = async (route) => {
  if (route.controller === AlumniSelfVisibilityController)
    requireHandler(route, AlumniSelfVisibilityController, 'visibility');
  else
    requireHandler(
      route,
      AlumniSelfConsentController,
      'profile',
      'putGrant',
      'revokeGrant',
      'putVisibility',
      'revokeVisibility',
    );
  let touched = 0;
  const prisma = new Proxy(
    {},
    {
      get: () => {
        touched += 1;
        return undefined;
      },
    },
  );
  const ports = {
    resolveSubject: () => {
      touched += 1;
      return Promise.resolve({ alumniId: 'a-1', adult: true });
    },
  };
  const deps = [prisma, {}, {}, ports] as never as ConstructorParameters<
    typeof AlumniSelfConsentService
  >;
  const controller =
    route.controller === AlumniSelfVisibilityController
      ? new AlumniSelfVisibilityController(
          new AlumniSelfVisibilityService(...deps),
        )
      : new AlumniSelfConsentController(new AlumniSelfConsentService(...deps));
  const call = (extra: Extra) => {
    const req = sessionRequest(route, extra);
    // Every handler takes the request last; the others are params and body.
    const before = Array.from({ length: route.handler.length - 1 }, () => ({}));
    return outcome(() =>
      (route.handler as (...args: unknown[]) => unknown).call(
        controller,
        ...before,
        req,
      ),
    );
  };
  const actual = {
    boundAlumnus: await call({}),
    sibling: await call(NAMES_SIBLING.siblingQuery),
    foreignTenant: await call({ user: { sub: 'u-1', tenant_id: TENANT_B } }),
    impersonated: await call(IMPERSONATED),
    lookupsOrReads: String(touched),
  };
  return {
    actual,
    expected: {
      boundAlumnus: '404',
      sibling: '404',
      foreignTenant: '404',
      impersonated: '404',
      lookupsOrReads: '0',
    },
  };
};
