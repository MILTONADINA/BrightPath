/**
 * FR-005 (BP-RELEASE-AC-001): no ICT row is admitted by FIRST_SCHOOL_PORTAL_V1,
 * so every /it-support route is denied in a release-restricted runtime, every
 * handler carries a row marker, and none is a release-authority probe.
 */
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../../common/decorators/release-authority-probe.decorator';
import { ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1 } from '../../common/capabilities/ict-support.capabilities';
import { ItSupportController } from '../it-support.controller';
import {
  ICT_RELEASE_ROW_KEY,
  IctReleaseGuard,
  isIctRowReachable,
} from './ict-release.guard';

const handlers = Object.getOwnPropertyNames(
  ItSupportController.prototype,
).filter((n) => n !== 'constructor');
const proto = ItSupportController.prototype as unknown as Record<
  string,
  object
>;

describe('feature 20 BP-RELEASE-AC-001 FR-005 ICT routes are dark under FIRST_SCHOOL_PORTAL_V1', () => {
  it('the profile admits no ICT row', () => {
    expect(ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1).toEqual([]);
  });

  it('every handler carries a requirement-row marker and no probe marker', () => {
    expect(handlers.length).toBeGreaterThanOrEqual(6);
    for (const name of handlers) {
      expect(Reflect.getMetadata(ICT_RELEASE_ROW_KEY, proto[name])).toMatch(
        /^BP-ICT-/,
      );
      expect(
        Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, proto[name]),
      ).toBeUndefined();
    }
    expect(handlers).not.toContain('findDevices');
  });

  it.each([
    [{ NODE_ENV: 'production' }],
    [{ NODE_ENV: 'test', VERCEL: '1' }],
    [{ NODE_ENV: 'development', VERCEL_ENV: 'preview' }],
    [{}],
  ])('denies every ICT row in restricted runtime %j', (env) => {
    for (const row of [
      'BP-ICT-SUPPORT-TICKET-001',
      'BP-ICT-SUPPORT-AUTHORITY-001',
    ]) {
      expect(isIctRowReachable(row, env)).toBe(false);
    }
  });

  it('admits a marked row in an unrestricted local test runtime', () => {
    expect(
      isIctRowReachable('BP-ICT-SUPPORT-TICKET-001', { NODE_ENV: 'test' }),
    ).toBe(true);
  });

  it('admits a row the release profile lists, even in a restricted runtime', () => {
    expect(
      isIctRowReachable(
        'BP-ICT-SUPPORT-TICKET-001',
        { NODE_ENV: 'production' },
        ['BP-ICT-SUPPORT-TICKET-001'],
      ),
    ).toBe(true);
  });

  it('an unmarked route is refused in every runtime', () => {
    expect(isIctRowReachable(undefined, { NODE_ENV: 'test' })).toBe(false);
  });

  it('the guard throws the single disabled-operation response', () => {
    const previous = { ...process.env };
    process.env.NODE_ENV = 'production';
    const guard = new IctReleaseGuard(new Reflector());
    const ctx = {
      getHandler: () => proto.listTickets,
      getClass: () => ItSupportController,
    } as never;
    try {
      expect(() => guard.canActivate(ctx)).toThrow(
        expect.objectContaining({ status: 503 }),
      );
    } finally {
      process.env = previous;
    }
  });
});
