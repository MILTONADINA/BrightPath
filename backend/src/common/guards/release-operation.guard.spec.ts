import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { ReleaseOperationGuard } from './release-operation.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_CONTROL_ROUTE_KEY } from '../decorators/release-control-route.decorator';

class SyncController { syncTable() {} }
class SyncRecordController { syncRecordCreate() {} syncRecordUpdate() {} syncRecordDelete() {} }
class SyncOfflineController { getOfflinePack() {} }
class SyncConflictReadController { read() {} }
class AttendanceController { list() {} }

type Cls = { new (): object; prototype: object };

function ctx(cls: Cls, handler: string): ExecutionContext {
  const fn = (cls.prototype as Record<string, () => void>)[handler];
  return { getHandler: () => fn, getClass: () => cls } as unknown as ExecutionContext;
}

function guard(disabled = false, meta: Record<string, boolean> = {}) {
  const reflector = { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
  const state = { isDisabled: jest.fn().mockResolvedValue(disabled) };
  return { g: new ReleaseOperationGuard(reflector, state as never), state };
}

const LEGACY: [Cls, string][] = [
  [SyncController, 'syncTable'],
  [SyncRecordController, 'syncRecordCreate'],
  [SyncRecordController, 'syncRecordUpdate'],
  [SyncRecordController, 'syncRecordDelete'],
  [SyncOfflineController, 'getOfflinePack'],
];

describe('FR-010 legacy generic sync routes are denied in the release artifact', () => {
  const saved = { ...process.env };
  afterEach(() => { process.env = { ...saved }; });

  it.each(LEGACY)('FR-010 %p.%s answers 404 RELEASE.OPERATION.DISABLED in a restricted runtime', async (cls, handler) => {
    process.env.NODE_ENV = 'production';
    await expect(guard().g.canActivate(ctx(cls, handler))).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
  });

  it.each(LEGACY)('FR-010 %p.%s is report-only in development and test', async (cls, handler) => {
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    await expect(guard().g.canActivate(ctx(cls, handler))).resolves.toBe(true);
  });

  it('FR-010 a non-legacy route is untouched in a restricted runtime', async () => {
    process.env.NODE_ENV = 'production';
    await expect(guard().g.canActivate(ctx(AttendanceController, 'list'))).resolves.toBe(true);
  });
});

describe('FR-015 emergency disable through the global gate', () => {
  it('FR-015 a disabled release denies product routes with 503', async () => {
    await expect(guard(true).g.canActivate(ctx(AttendanceController, 'list'))).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' }),
    });
  });

  it('FR-015 probes, the release-control path and reconciliation reads stay reachable while disabled', async () => {
    const probe = guard(true, { [RELEASE_AUTHORITY_PROBE_KEY]: true });
    await expect(probe.g.canActivate(ctx(AttendanceController, 'list'))).resolves.toBe(true);
    expect(probe.state.isDisabled).not.toHaveBeenCalled();
    const control = guard(true, { [RELEASE_CONTROL_ROUTE_KEY]: true });
    await expect(control.g.canActivate(ctx(AttendanceController, 'list'))).resolves.toBe(true);
    await expect(guard(true).g.canActivate(ctx(SyncConflictReadController, 'read'))).resolves.toBe(true);
  });
});
