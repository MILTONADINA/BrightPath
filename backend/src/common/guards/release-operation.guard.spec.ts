import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Controller, ExecutionContext, Get, Post } from '@nestjs/common';
import { ReleaseOperationGuard } from './release-operation.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_CONTROL_ROUTE_KEY } from '../decorators/release-control-route.decorator';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import type { CatalogueEntry } from '../release-operation-catalogue.helper';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ElevationCeremonyController } from '../../auth/web-ceremonies/elevation-ceremony.controller';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseAdmissionGuard } from './release-admission.guard';

class SyncController {
  refuseTableEnvelope() {}
}
class SyncRecordController {
  syncRecordCreate() {}
  syncRecordUpdate() {}
  syncRecordDelete() {}
}
class SyncOfflineController {
  getOfflinePack() {}
}
class AttendanceController {
  list() {}
}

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
  const reflector = {
    getAllAndOverride: (key: string) => meta[key],
  } as unknown as Reflector;
  const state = {
    isDisabled: jest.fn().mockResolvedValue(disabled),
    isDisabledFresh: jest.fn().mockResolvedValue(disabled),
  };
  const admission = {
    admittedOperationIds: jest.fn().mockResolvedValue(admitted),
  };
  const catalogue = new ReleaseCatalogueGateService(
    entries,
    admission as never,
  );
  return {
    g: new ReleaseOperationGuard(reflector, state as never, catalogue),
    state,
    admission,
    catalogue,
  };
}

const LEGACY: [Cls, string][] = [
  [SyncController, 'refuseTableEnvelope'],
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
afterEach(() => {
  process.env = { ...saved };
});

describe('FR-010 legacy generic sync routes are denied in the release artifact', () => {
  it.each(LEGACY)(
    'FR-010 %p.%s answers 404 RELEASE.OPERATION.DISABLED in a restricted runtime',
    async (cls, handler) => {
      production();
      await expect(
        guard().g.canActivate(ctx(cls, handler)),
      ).rejects.toMatchObject({
        status: 404,
        response: expect.objectContaining({
          code: 'RELEASE.OPERATION.DISABLED',
        }),
      });
    },
  );

  it.each(LEGACY)(
    'FR-010 %p.%s is report-only in development and test',
    async (cls, handler) => {
      testRuntime();
      await expect(guard().g.canActivate(ctx(cls, handler))).resolves.toBe(
        true,
      );
    },
  );
});

describe('FR-008 unmapped bindings are denied by the closed catalogue', () => {
  it.each(
    RELEASE_CATALOGUE_ENTRIES.filter((e) => e.control_plane !== undefined),
  )(
    'P2 $binding without its typed binding is refused over HTTP',
    async (entry) => {
      production();
      const [method, path] = entry.binding.split(' ');
      const verb = method === 'GET' ? Get : Post;
      const invoked = jest.fn();
      @Controller()
      class MissingControlBindingController {
        @verb(path.replace('/api/v1/', ''))
        invoke() {
          invoked();
          return {};
        }
      }
      const missing = guard(
        false,
        {},
        new Set([entry.catalogue_operation_id]),
        RELEASE_CATALOGUE_ENTRIES.filter((e) => e !== entry),
      );
      const module = await Test.createTestingModule({
        controllers: [MissingControlBindingController],
      }).compile();
      const app = module.createNestApplication({ logger: false });
      app.setGlobalPrefix('api/v1');
      app.useGlobalGuards(missing.g);
      try {
        await app.init();
        const url = path.replace(':intentId', 'fixture-intent');
        const client = request(app.getHttpServer());
        const response = await (method === 'GET'
          ? client.get(url)
          : client.post(url).send({}));
        expect(response.status).toBe(404);
        expect(response.body.code).toBe('RELEASE.OPERATION.DISABLED');
        expect(invoked).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    },
  );
  it.each(['PLATFORM_RELEASE_CONTROL', 'PLATFORM_TENANT_LIFECYCLE'])(
    'Amendment 4 ingress: %s is refused over HTTP by release admission before the ceremony can run',
    async (purpose) => {
      production();
      const closed = guard();
      const moduleRef = await Test.createTestingModule({
        controllers: [ElevationCeremonyController],
        providers: [
          Reflector,
          SupabaseGuard,
          { provide: WEB_CEREMONIES_RUNTIME, useValue: null },
        ],
      }).compile();
      const app = moduleRef.createNestApplication({ logger: false });
      app.setGlobalPrefix('api/v1');
      app.useGlobalGuards(new ReleaseAdmissionGuard(new Reflector()), closed.g);
      try {
        await app.init();
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/elevate')
          .send({ purpose });
        expect(res.status).toBe(503);
        expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
        expect(closed.admission.admittedOperationIds).not.toHaveBeenCalled();
        console.log(
          `RELEASE_CONTROL_BOOTSTRAP_BLOCKER POST /api/v1/auth/web-session/elevate status=${res.status} code=${res.body.code}`,
        );
        process.stdout.write(
          `PLATFORM_ELEVATION_INGRESS purpose=${purpose} status=${res.status} code=${res.body.code}\n`,
        );
      } finally {
        await app.close();
      }
    },
  );

  it('FR-008 an uncatalogued route answers 404 RELEASE.OPERATION.DISABLED in a restricted runtime', async () => {
    production();
    await expect(
      guard().g.canActivate(ctx(AttendanceController, 'list')),
    ).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
  });

  it('FR-008 BP-RELEASE-AC-005 a neighbour of a catalogued route inherits nothing', async () => {
    production();
    await expect(
      guard().g.canActivate(ctx(SyncConflictReadController, 'read')),
    ).resolves.toBe(true);
    await expect(
      guard().g.canActivate(ctx(SyncConflictReadController, 'list')),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('FR-008 an uncatalogued route is report-only in development and test', async () => {
    testRuntime();
    await expect(
      guard().g.canActivate(ctx(AttendanceController, 'list')),
    ).resolves.toBe(true);
  });

  it('FR-008 the catalogue verdict: a catalogued but unadmitted operation is 404; admitted is served', async () => {
    const version = ctx(AppVersion, 'versionCheck');
    const unadmitted = await guard().catalogue.evaluate(version);
    expect(unadmitted.verdict).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
    });
    const admitted = guard(false, {}, new Set(['meta.version_policy.check']));
    const served = await admitted.catalogue.evaluate(version);
    expect(served.verdict.allow).toBe(true);
  });

  it('FR-008 the catalogue verdict for an unreadable admission store is 503 RELEASE.AUTHORITY.UNAVAILABLE', async () => {
    const version = ctx(AppVersion, 'versionCheck');
    const unreadable = guard(false, {}, null).catalogue;
    const { verdict } = await unreadable.evaluate(version);
    expect(verdict).toMatchObject({
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
    });
  });

  it('INV-AUTHZ-028 restricted: a compiled typed entry defers to ADR-007 and no admission store is read', async () => {
    production();
    for (const admitted of [new Set<string>(), null]) {
      const unadmitted = guard(false, {}, admitted);
      const version = ctx(AppVersion, 'versionCheck');
      await expect(unadmitted.g.canActivate(version)).resolves.toBe(true);
      expect(unadmitted.admission.admittedOperationIds).not.toHaveBeenCalled();
    }
  });

  it('INV-AUTHZ-028 restricted: the emergency-disable row is read uncached, never through the cache', async () => {
    production();
    const disabled = guard(true);
    const version = ctx(AppVersion, 'versionCheck');
    await expect(disabled.g.canActivate(version)).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      }),
    });
    expect(disabled.state.isDisabledFresh).toHaveBeenCalledTimes(1);
    expect(disabled.state.isDisabled).not.toHaveBeenCalled();
  });

  it('outside a restricted runtime: the cached disable read and the report-only catalogue verdict are unchanged', async () => {
    testRuntime();
    const report = guard(false, {}, new Set());
    const version = ctx(AppVersion, 'versionCheck');
    await expect(report.g.canActivate(version)).resolves.toBe(true);
    expect(report.state.isDisabled).toHaveBeenCalledTimes(1);
    expect(report.state.isDisabledFresh).not.toHaveBeenCalled();
    expect(report.admission.admittedOperationIds).toHaveBeenCalledTimes(1);
  });

  it('P2 retained feature-39 control bindings refuse rather than gain TCB authority', async () => {
    production();
    await expect(
      guard().g.canActivate(ctx(ReleaseControlController, 'listReceipts')),
    ).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
    await expect(
      guard().g.canActivate(ctx(ReleaseControlController, 'admit')),
    ).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
  });

  it('BP-BLUEPRINT-0020-R01-AC-001 deleting a mapping denies its direct call', async () => {
    production();
    const without = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.binding !== 'GET /api/v1/release-control/receipts',
    );
    await expect(
      guard(false, {}, new Set(), without).g.canActivate(
        ctx(ReleaseControlController, 'listReceipts'),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('FR-015 emergency disable through the global gate', () => {
  it('FR-015 a disabled release denies product routes with 503', async () => {
    await expect(
      guard(true).g.canActivate(ctx(AttendanceController, 'list')),
    ).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      }),
    });
  });

  it('FR-015 probes, the release-control path and reconciliation reads stay reachable while disabled', async () => {
    testRuntime();
    const probe = guard(true, { [RELEASE_AUTHORITY_PROBE_KEY]: true });
    await expect(
      probe.g.canActivate(ctx(AttendanceController, 'list')),
    ).resolves.toBe(true);
    expect(probe.state.isDisabled).not.toHaveBeenCalled();
    const control = guard(true, { [RELEASE_CONTROL_ROUTE_KEY]: true });
    await expect(
      control.g.canActivate(ctx(AttendanceController, 'list')),
    ).resolves.toBe(true);
    await expect(
      guard(true).g.canActivate(ctx(SyncConflictReadController, 'read')),
    ).resolves.toBe(true);
  });

  it('FR-015 the catalogued reconciliation read stays reachable while disabled in a restricted runtime', async () => {
    production();
    await expect(
      guard(true).g.canActivate(ctx(SyncConflictReadController, 'read')),
    ).resolves.toBe(true);
    await expect(
      guard(true).g.canActivate(ctx(SyncConflictReadController, 'list')),
    ).rejects.toMatchObject({ status: 503 });
  });
});
