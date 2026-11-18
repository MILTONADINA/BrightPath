import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Controller, ExecutionContext, Get, Post } from '@nestjs/common';
import { ReleaseOperationGuard } from './release-operation.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_CONTROL_ROUTE_KEY } from '../decorators/release-control-route.decorator';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import type { CatalogueEntry } from '../release-operation-catalogue.helper';

class SyncController { syncTable() {} }
class SyncRecordController { syncRecordCreate() {} syncRecordUpdate() {} syncRecordDelete() {} }
class SyncOfflineController { getOfflinePack() {} }
class AttendanceController { list() {} }

@Controller('release-control')
class ReleaseControlController {
  @Get('receipts') listReceipts() {}
  @Post('admissions') admit() {}
}

@Controller('sync/conflicts')
class SyncConflictReadController {
  @Get(':table/:id') read() {}
  // Neighbour of a catalogued route, deliberately NOT catalogued.
  @Get(':table') list() {}
}

@Controller('app')
class AppVersion {
  @Get('version-check') versionCheck() {}
}

type Cls = { new (): object; prototype: object };

function ctx(cls: Cls, handler: string): ExecutionContext {
  const fn = (cls.prototype as Record<string, () => void>)[handler];
  return {
    getHandler: () => fn,
    getClass: () => cls,
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
}

function guard(
  disabled = false,
  meta: Record<string, boolean> = {},
  admitted: ReadonlySet<string> | null = new Set(),
  entries: readonly CatalogueEntry[] = RELEASE_CATALOGUE_ENTRIES,
) {
  const reflector = { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
  const state = { isDisabled: jest.fn().mockResolvedValue(disabled) };
  const admission = { admittedOperationIds: jest.fn().mockResolvedValue(admitted) };
  const catalogue = new ReleaseCatalogueGateService(entries, admission as never);
  return { g: new ReleaseOperationGuard(reflector, state as never, catalogue), state, admission };
}

const LEGACY: [Cls, string][] = [
  [SyncController, 'syncTable'],
  [SyncRecordController, 'syncRecordCreate'],
  [SyncRecordController, 'syncRecordUpdate'],
  [SyncRecordController, 'syncRecordDelete'],
  [SyncOfflineController, 'getOfflinePack'],
];

const saved = { ...process.env };
function production() {
  process.env.NODE_ENV = 'production';
}
function testRuntime() {
  process.env.NODE_ENV = 'test';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
}
afterEach(() => { process.env = { ...saved }; });

describe('FR-010 legacy generic sync routes are denied in the release artifact', () => {
  it.each(LEGACY)('FR-010 %p.%s answers 404 RELEASE.OPERATION.DISABLED in a restricted runtime', async (cls, handler) => {
    production();
    await expect(guard().g.canActivate(ctx(cls, handler))).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
  });

  it.each(LEGACY)('FR-010 %p.%s is report-only in development and test', async (cls, handler) => {
    testRuntime();
    await expect(guard().g.canActivate(ctx(cls, handler))).resolves.toBe(true);
  });
});

describe('FR-008 unmapped bindings are denied by the closed catalogue', () => {
  it('FR-008 an uncatalogued route answers 404 RELEASE.OPERATION.DISABLED in a restricted runtime', async () => {
    production();
    await expect(guard().g.canActivate(ctx(AttendanceController, 'list'))).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
  });

  it('FR-008 BP-RELEASE-AC-005 a neighbour of a catalogued route inherits nothing', async () => {
    production();
    await expect(guard().g.canActivate(ctx(SyncConflictReadController, 'read'))).resolves.toBe(true);
    await expect(guard().g.canActivate(ctx(SyncConflictReadController, 'list'))).rejects.toMatchObject({ status: 404 });
  });

  it('FR-008 an uncatalogued route is report-only in development and test', async () => {
    testRuntime();
    await expect(guard().g.canActivate(ctx(AttendanceController, 'list'))).resolves.toBe(true);
  });

  it('FR-008 a catalogued but unadmitted operation answers 404; admitted is served', async () => {
    production();
    await expect(guard().g.canActivate(ctx(AppVersion, 'versionCheck'))).rejects.toMatchObject({ status: 404 });
    const admitted = guard(false, {}, new Set(['meta.version_policy.check']));
    await expect(admitted.g.canActivate(ctx(AppVersion, 'versionCheck'))).resolves.toBe(true);
  });

  it('FR-008 an unreadable admission store answers 503 RELEASE.AUTHORITY.UNAVAILABLE', async () => {
    production();
    await expect(guard(false, {}, null).g.canActivate(ctx(AppVersion, 'versionCheck'))).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' }),
    });
  });

  it('FR-012 manifest-independent boot rules serve the release-control TCB path without a manifest', async () => {
    production();
    await expect(guard().g.canActivate(ctx(ReleaseControlController, 'listReceipts'))).resolves.toBe(true);
    await expect(guard().g.canActivate(ctx(ReleaseControlController, 'admit'))).resolves.toBe(true);
  });

  it('BP-BLUEPRINT-0020-R01-AC-001 deleting a mapping denies its direct call', async () => {
    production();
    const without = RELEASE_CATALOGUE_ENTRIES.filter((e) => e.binding !== 'GET /api/v1/release-control/receipts');
    await expect(
      guard(false, {}, new Set(), without).g.canActivate(ctx(ReleaseControlController, 'listReceipts')),
    ).rejects.toMatchObject({ status: 404 });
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
    testRuntime();
    const probe = guard(true, { [RELEASE_AUTHORITY_PROBE_KEY]: true });
    await expect(probe.g.canActivate(ctx(AttendanceController, 'list'))).resolves.toBe(true);
    expect(probe.state.isDisabled).not.toHaveBeenCalled();
    const control = guard(true, { [RELEASE_CONTROL_ROUTE_KEY]: true });
    await expect(control.g.canActivate(ctx(AttendanceController, 'list'))).resolves.toBe(true);
    await expect(guard(true).g.canActivate(ctx(SyncConflictReadController, 'read'))).resolves.toBe(true);
  });

  it('FR-015 the catalogued reconciliation read stays reachable while disabled in a restricted runtime', async () => {
    production();
    await expect(guard(true).g.canActivate(ctx(SyncConflictReadController, 'read'))).resolves.toBe(true);
    await expect(guard(true).g.canActivate(ctx(SyncConflictReadController, 'list'))).rejects.toMatchObject({ status: 503 });
  });
});
