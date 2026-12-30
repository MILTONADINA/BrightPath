import { readdirSync } from 'fs';
import { HttpException, type ExecutionContext } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AppController } from '../app.controller';
import { CONTACT_FORM_PAUSED_CODE } from '../contact/contact-form-paused';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  ADMISSIONS_ROW_IDS,
  isAdmissionsRowAdmitted,
} from './admissions-release-profile';

/*
 * FR-017 (BP-RELEASE-AC-001, INV-AUTHZ-028), features/feature-04-admissions.md:
 * while FIRST_SCHOOL_PORTAL_V1 keeps the admissions rows disabled, each
 * operation has no reachable success path. This is the whole-row inventory:
 * it loads EVERY controller file under src/admissions, so a new route that
 * forgets the release guard or its catalogue binding fails here even though no
 * per-route test names it. Jobs (cron routes) are operations too.
 */

type Ctor = abstract new (...args: never[]) => unknown;
type Route = {
  controller: Ctor;
  handlerName: string;
  handler: (...args: unknown[]) => unknown;
};

function admissionsControllers(): Ctor[] {
  const files = readdirSync(__dirname).filter((f) =>
    f.endsWith('.controller.ts'),
  );
  const found: Ctor[] = [];
  for (const file of files) {
    const mod = require(`./${file}`) as Record<string, unknown>;
    for (const value of Object.values(mod)) {
      if (
        typeof value === 'function' &&
        Reflect.getMetadata(PATH_METADATA, value) !== undefined
      ) {
        found.push(value as Ctor);
      }
    }
  }
  return found;
}

function routesOf(controller: Ctor): Route[] {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => ({ name, fn: proto[name] }))
    .filter(
      ({ fn }) =>
        typeof fn === 'function' &&
        Reflect.getMetadata(METHOD_METADATA, fn) !== undefined,
    )
    .map(({ name, fn }) => ({
      controller,
      handlerName: name,
      handler: fn as Route['handler'],
    }));
}

function guardChain(route: Route): unknown[] {
  return [
    ...((Reflect.getMetadata(GUARDS_METADATA, route.controller) as
      unknown[] | undefined) ?? []),
    ...((Reflect.getMetadata(GUARDS_METADATA, route.handler) as
      unknown[] | undefined) ?? []),
  ];
}

function contextFor(route: Route): ExecutionContext {
  return {
    getHandler: () => route.handler,
    getClass: () => route.controller,
  } as unknown as ExecutionContext;
}

describe('feature 04 BP-RELEASE-AC-001 INV-AUTHZ-028 FR-017: whole-row route inventory (navigation is proved in the portal by BP-RELEASE-AC-001.FR-017.feature-04-navigation.test.tsx)', () => {
  const controllers = admissionsControllers();
  const routes = controllers.flatMap(routesOf);
  const guard = new AdmissionsReleaseGuard(new Reflector());

  it('BP-RELEASE-AC-001 INV-AUTHZ-028 FR-017: every admissions route and job, found by scanning every controller file, answers the typed RELEASE.OPERATION.DISABLED denial at the server before any domain read, and the paused /contact form answers 503', async () => {
    // The scan really found the surface (16 controller files today).
    expect(controllers.length).toBeGreaterThanOrEqual(16);
    expect(routes.length).toBeGreaterThanOrEqual(16);

    // The profile admits no admissions row.
    for (const row of ADMISSIONS_ROW_IDS) {
      expect(isAdmissionsRowAdmitted(row)).toBe(false);
    }

    const reflector = new Reflector();
    const offenders: string[] = [];
    for (const route of routes) {
      const name = `${route.controller.name}.${route.handlerName}`;
      const chain = guardChain(route);
      const at = chain.indexOf(AdmissionsReleaseGuard);
      // The release guard runs first; only a job's cron-secret check may
      // precede it, and that check reads no domain data.
      const before = at < 0 ? null : chain.slice(0, at);
      if (
        before === null ||
        before.some((g) => g !== CronSecretGuard) ||
        before.length > 1
      ) {
        offenders.push(`${name}: release guard missing or not first`);
        continue;
      }
      const row = reflector.getAllAndOverride<string | undefined>(
        'admissionsRowId',
        [route.handler, route.controller],
      );
      if (
        row === undefined ||
        !(ADMISSIONS_ROW_IDS as readonly string[]).includes(row)
      ) {
        offenders.push(`${name}: not bound to a catalogue row`);
        continue;
      }
      let denial: unknown = null;
      try {
        guard.canActivate(contextFor(route));
      } catch (error) {
        denial = error;
      }
      if (
        !(denial instanceof DomainException) ||
        (denial.getResponse() as { code?: string }).code !==
          ErrorCode.RELEASE_OPERATION_DISABLED ||
        denial.getStatus() !==
          ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]
      ) {
        offenders.push(`${name}: guard did not answer the typed denial`);
      }
    }
    expect(offenders).toEqual([]);

    // The existing marketing /contact form is paused: its backend route
    // answers 503 CONTACT_FORM_PAUSED and runs no service call.
    const appService = { getHello: jest.fn() };
    const app = new AppController(appService as never);
    const paused = await app
      .submitContactForm({} as never)
      .catch((error: unknown) => error);
    expect(paused).toBeInstanceOf(HttpException);
    expect((paused as HttpException).getStatus()).toBe(503);
    expect(
      ((paused as HttpException).getResponse() as { code?: string }).code,
    ).toBe(CONTACT_FORM_PAUSED_CODE);
    expect(appService.getHello).not.toHaveBeenCalled();
  });
});
