/** SEC-109 / INV-AUTHZ-156: include unscheduled HTTP-only sibling triggers. */
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import {
  appGuardsOf,
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
} from '../common/testing/app-module-routes.spec-helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';

const appModule = loadAppModule({ fullSurface: true });
const routes = compiledRoutesOf(appModule).filter((route) =>
  routeGuards(route).includes(CronSecretGuard),
);
const saved = process.env.NODE_ENV;
beforeEach(() => {
  process.env.NODE_ENV = 'production';
});
afterEach(() => {
  if (saved === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = saved;
});

it('discovers every scheduled binding behind the installed global operation guard', () => {
  expect(appGuardsOf(appModule)).toContain(ReleaseOperationGuard);
  expect(routes.length).toBeGreaterThanOrEqual(10);
  for (const job of SCHEDULED_CONTROL_PLANE_JOBS)
    expect(routes.map((route) => route.binding)).toContain(`GET ${job.path}`);
});

it.each(['disabled', 'unreadable'] as const)(
  'all compiled cron entry points refuse %s state through the shared HTTP decision',
  async (state) => {
    const read = jest.fn(async () => {
      if (state === 'unreadable') throw new Error('state unavailable');
      return { emergency_disabled: true };
    });
    const module = await Test.createTestingModule({
      providers: [
        ReleaseOperationGuard,
        ReleaseDisableStateService,
        Reflector,
        {
          provide: PrismaService,
          useValue: { release_control_state: { findUnique: read } },
        },
        { provide: ReleaseCatalogueGateService, useValue: {} },
      ],
    }).compile();
    try {
      for (const route of routes) {
        await expect(
          module.get(ReleaseOperationGuard).canActivate(routeContext(route)),
        ).rejects.toMatchObject({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' });
        process.stdout.write(
          `SCHEDULER_HTTP_CENSUS state=${state} ${route.binding}\n`,
        );
      }
      expect(read).toHaveBeenCalledTimes(routes.length);
      process.stdout.write(
        `SCHEDULER_HTTP_CENSUS state=${state} routes=${routes.length} bypasses=0\n`,
      );
    } finally {
      await module.close();
    }
  },
);
