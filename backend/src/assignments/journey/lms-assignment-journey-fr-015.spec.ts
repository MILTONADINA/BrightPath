import {
  LMS_JOURNEY_ENABLED_PROFILES,
  LMS_JOURNEY_NO_STORE_HEADERS,
  LMS_JOURNEY_OPERATION,
  LMS_JOURNEY_TRANSPORT,
  isJourneyOperationEnabled,
} from './lms-assignment-journey.operations';
import {
  LMS_JOURNEY_CAPABILITY,
  LMS_JOURNEY_ROLE_GRANTS,
  journeyCapabilitiesForRoles,
} from '../../common/capabilities/lms-assignment-journey.capabilities';

describe('FR-015 journey is online-only and disabled by default', () => {
  it('declares no queued write, offline draft or cached private file URL', () => {
    expect(LMS_JOURNEY_TRANSPORT.onlineOnly).toBe(true);
    expect(LMS_JOURNEY_TRANSPORT.queueableWrites).toBe(false);
    expect(LMS_JOURNEY_TRANSPORT.offlineDraft).toBe(false);
    expect(LMS_JOURNEY_TRANSPORT.cachePrivateFileUrls).toBe(false);
    expect(LMS_JOURNEY_NO_STORE_HEADERS['Cache-Control']).toBe('no-store');
  });

  it('is not admitted by FIRST_SCHOOL_PORTAL_V1 or any unknown profile', () => {
    expect(LMS_JOURNEY_ENABLED_PROFILES).toEqual([]);
    for (const op of Object.values(LMS_JOURNEY_OPERATION)) {
      expect(isJourneyOperationEnabled('FIRST_SCHOOL_PORTAL_V1', op)).toBe(
        false,
      );
      expect(isJourneyOperationEnabled(undefined, op)).toBe(false);
      expect(isJourneyOperationEnabled('anything', op)).toBe(false);
    }
  });

  it('grants no capability to any role until OWNER-GRANT-001 is decided', () => {
    for (const cap of Object.values(LMS_JOURNEY_CAPABILITY)) {
      expect(LMS_JOURNEY_ROLE_GRANTS[cap]).toEqual([]);
    }
    const held = journeyCapabilitiesForRoles(['admin', 'teacher', 'principal']);
    expect(held.size).toBe(0);
  });

  it('derives a capability only from an explicit grant', () => {
    const held = journeyCapabilitiesForRoles(['teacher'], {
      ...LMS_JOURNEY_ROLE_GRANTS,
      [LMS_JOURNEY_CAPABILITY.PUBLISH]: ['teacher'],
    });
    expect([...held]).toEqual([LMS_JOURNEY_CAPABILITY.PUBLISH]);
  });
});

describe('FR-015 every journey route answers RELEASE.OPERATION.DISABLED until admitted', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Reflector } = require('@nestjs/core');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const guardModule = require('./lms-assignment-journey-admission.guard');
  const context = (operation: string | undefined) => {
    const handler = () => undefined;
    if (operation)
      Reflect.defineMetadata(
        guardModule.LMS_JOURNEY_OPERATION_KEY,
        operation,
        handler,
      );
    return { getHandler: () => handler, getClass: () => class {} };
  };
  const codeOf = (fn: () => unknown) => {
    try {
      fn();
      return 'ADMITTED';
    } catch (error) {
      return (error as { getResponse: () => { code: string } }).getResponse()
        .code;
    }
  };

  it('denies with 404 RELEASE.OPERATION.DISABLED under the default and a V1 profile', () => {
    for (const resolver of [
      undefined,
      () => undefined,
      () => 'FIRST_SCHOOL_PORTAL_V1',
    ]) {
      const guard = new guardModule.LmsJourneyAdmissionGuard(
        new Reflector(),
        resolver,
      );
      expect(
        codeOf(() => guard.canActivate(context(LMS_JOURNEY_OPERATION.PUBLISH))),
      ).toBe('RELEASE.OPERATION.DISABLED');
    }
  });

  it('fails closed for a route that declares no operation', () => {
    const guard = new guardModule.LmsJourneyAdmissionGuard(
      new Reflector(),
      () => 'anything',
    );
    expect(codeOf(() => guard.canActivate(context(undefined)))).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
  });
});
