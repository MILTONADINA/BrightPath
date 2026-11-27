import { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import {
  LMS_JOURNEY_OPERATION_KEY,
  LmsJourneyAdmissionGuard,
} from '../lms-assignment-journey-admission.guard';
import { codeOf } from '../lms-assignment-journey.spec-helper';

/** Shared assertions for the Feature 64 legacy-cutover controller specs (not a test file). */

type Handler = (...args: never[]) => unknown;

export function routeGuards(handler: Handler): unknown[] {
  return (
    (Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[] | undefined) ??
    []
  );
}

export function routeOperation(handler: Handler): string | undefined {
  return Reflect.getMetadata(LMS_JOURNEY_OPERATION_KEY, handler) as
    string | undefined;
}

export function routeIsDeprecated(handler: Handler): boolean {
  const operation = Reflect.getMetadata('swagger/apiOperation', handler) as
    { deprecated?: boolean } | undefined;
  return operation?.deprecated === true;
}

/** Runs the real admission guard for one handler with the given active profile. */
export async function admissionCode(
  controllerClass: abstract new (...args: never[]) => unknown,
  handler: Handler,
  profile?: string,
): Promise<string | undefined> {
  const guard = new LmsJourneyAdmissionGuard(new Reflector(), () => profile);
  const context = {
    getHandler: () => handler,
    getClass: () => controllerClass,
  } as unknown as ExecutionContext;
  return codeOf(Promise.resolve().then(() => guard.canActivate(context)));
}

/** Minimal express Response double for replayAware/noStore. */
export function responseDouble() {
  return { status: jest.fn().mockReturnThis(), setHeader: jest.fn() };
}
