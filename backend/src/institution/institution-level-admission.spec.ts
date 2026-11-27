import 'reflect-metadata';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { InstitutionModule } from './institution.module';
import {
  assertInstitutionLevelAdmitted,
  isLevelAdmitted,
  resolveInstitutionLevel,
} from './institution-level-admission.helper';
import { InstitutionLevelAdmissionMiddleware } from './institution-level-admission.middleware';
import {
  ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
  admittedLevelsOf,
} from '../common/active-release-profile';
import { DomainException } from '../common/errors/domain.exception';

interface ProbedRoute {
  controller: string;
  method: string;
  path: string;
}

function institutionRoutes(): ProbedRoute[] {
  const controllers = (Reflect.getMetadata('controllers', InstitutionModule) ??
    []) as Array<new (...args: never[]) => unknown>;
  const routes: ProbedRoute[] = [];
  for (const ctrl of controllers) {
    const base = String(Reflect.getMetadata(PATH_METADATA, ctrl) ?? '');
    for (const name of Object.getOwnPropertyNames(ctrl.prototype)) {
      const handler = (ctrl.prototype as Record<string, unknown>)[name];
      if (name === 'constructor' || typeof handler !== 'function') continue;
      const sub = Reflect.getMetadata(PATH_METADATA, handler) as
        string | string[] | undefined;
      if (sub === undefined) continue;
      const verb = Reflect.getMetadata(
        METHOD_METADATA,
        handler,
      ) as RequestMethod;
      for (const p of Array.isArray(sub) ? sub : [sub]) {
        routes.push({
          controller: ctrl.name,
          method: RequestMethod[verb],
          path: `/api/v1/${base}/${p}`.replace(/\/+/g, '/'),
        });
      }
    }
  }
  return routes;
}

const PRIMARY_ONLY: ActiveReleaseProfile = {
  profileId: 'TEST_FIXTURE',
  signed: true,
  rows: [],
  admittedLevels: ['PRIMARY'],
};

describe('feature 61 FR-003 institution-level admission', () => {
  it('BP-BLUEPRINT-0766-001 FR-003: exhaustive route probe - every InstitutionModule route maps to a school level', () => {
    const routes = institutionRoutes();
    expect(routes.length).toBeGreaterThan(50);
    const unmapped = routes.filter(
      (r) => resolveInstitutionLevel(r.path) === null,
    );
    expect(unmapped).toEqual([]);
  });

  it('BP-BLUEPRINT-0766-001 FR-003: under the unsigned profile no institution route has a reachable success path', () => {
    const admitted = admittedLevelsOf(UNSIGNED_EMPTY_RELEASE_PROFILE);
    expect(Array.from(institutionRoutes()).length).toBeGreaterThan(0);
    for (const r of institutionRoutes()) {
      expect(isLevelAdmitted(resolveInstitutionLevel(r.path), admitted)).toBe(
        false,
      );
    }
  });

  it('BP-BLUEPRINT-0766-001 FR-003: a non-admitted level is refused for every method with the byte-identical registered denial', () => {
    const middleware = new InstitutionLevelAdmissionMiddleware(PRIMARY_ONLY);
    const bodies: string[] = [];
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      for (const url of [
        '/api/v1/institution/pre-primary/stats',
        '/api/v1/institution/secondary/x?profileId=PILOT',
      ]) {
        const next = jest.fn();
        try {
          middleware.use(
            { method, originalUrl: url, url } as never,
            {} as never,
            next,
          );
          throw new Error('admitted');
        } catch (e) {
          expect(e).toBeInstanceOf(DomainException);
          const ex = e as DomainException;
          expect(ex.getStatus()).toBe(404);
          bodies.push(JSON.stringify(ex.getResponse()));
        }
        expect(next).not.toHaveBeenCalled();
      }
    }
    expect(new Set(bodies).size).toBe(1);
    expect(JSON.parse(bodies[0])).toEqual({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available in this release.',
      details: null,
    });
  });

  it('BP-BLUEPRINT-0766-001 FR-003: an admitted level passes through unchanged', () => {
    const next = jest.fn();
    new InstitutionLevelAdmissionMiddleware(PRIMARY_ONLY).use(
      {
        method: 'GET',
        originalUrl: '/api/v1/primary/students/s/reading-assessment',
        url: '',
      } as never,
      {} as never,
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
    expect(() =>
      assertInstitutionLevelAdmitted(null, new Set(['PRIMARY'])),
    ).toThrow(DomainException);
  });
});
