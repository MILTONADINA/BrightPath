/**
 * INV-AUTHZ-351 (feature 05 FR-017, O-05-2): while support access is absent
 * from the build, an impersonation header or a live browser support elevation
 * is refused, whatever wrote the session row, and neither controller exists.
 */
import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import {
  compiledRoutesOf,
  loadAppModule,
} from '../common/testing/app-module-routes.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { applyBrowserSupportElevation } from './browser-support-elevation-context.helper';
import type { BffPrincipal } from './bff-web-session.response';
import {
  CALLER,
  platformAuthorityWorld,
} from './platform-operator-authority.world.spec-helper';
import { SupabaseStrategy } from './supabase.strategy';

const SESSION = '123e4567-e89b-42d3-a456-426614174000';
const TOKEN = `impersonation_${SESSION}`;

const request = (originalUrl: string, headers: Record<string, string> = {}) =>
  ({ originalUrl, headers, method: 'GET' }) as Partial<Request> as Request;

describe('INV-AUTHZ-351 support access is refused', () => {
  beforeAll(() => {
    process.env.SUPABASE_URL = 'https://test-project.supabase.co';
  });

  async function strategyOver(prisma: unknown) {
    const module = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    return module.get(SupabaseStrategy);
  }

  const payload = { sub: CALLER.tenantRow, role: 'authenticated' };

  it.each([
    '/api/v1/students',
    '/api/v1/auth/roles',
    '/api/v1/auth/impersonation/logs',
  ])(
    'refuses a request to %s that presents an impersonation token',
    async (url) => {
      const world = platformAuthorityWorld();
      const strategy = await strategyOver(world.prisma);
      await expect(
        strategy.validate(
          request(url, { 'x-impersonation-token': TOKEN }),
          payload,
        ),
      ).rejects.toMatchObject({
        status: 403,
        message: 'Support access is not available in this release.',
      });
      expect(
        world.$queryRaw.mock.calls
          .flat()
          .map((c: unknown) => JSON.stringify(c)),
      ).not.toContainEqual(expect.stringContaining('impersonation_logs'));
    },
  );

  it('authenticates the same caller as themselves without the header', async () => {
    const strategy = await strategyOver(platformAuthorityWorld().prisma);
    await expect(
      strategy.validate(request('/api/v1/students'), payload),
    ).resolves.toMatchObject({
      sub: CALLER.tenantRow,
      actorSub: undefined,
      impersonationSessionId: undefined,
    });
  });

  const actor = {
    sub: 'actor-1',
    userId: 'actor-1',
  } as Partial<BffPrincipal> as BffPrincipal;
  const elevated = (rows: unknown[]) =>
    ({ $queryRaw: jest.fn().mockResolvedValue(rows) }) as never;

  it('refuses a browser session that holds a live support elevation', async () => {
    await expect(
      applyBrowserSupportElevation(
        elevated([{ id: SESSION }]),
        actor,
        'web-session-1',
        request('/api/v1/students'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lets that browser session sign out and keeps one with no elevation', async () => {
    await expect(
      applyBrowserSupportElevation(
        elevated([{ id: SESSION }]),
        actor,
        'web-session-1',
        request('/api/v1/auth/web-session/logout'),
      ),
    ).resolves.toBe(actor);
    await expect(
      applyBrowserSupportElevation(
        elevated([]),
        actor,
        'web-session-1',
        request('/api/v1/students'),
      ),
    ).resolves.toBe(actor);
  });

  it('compiles neither the impersonation nor the support-elevation routes', () => {
    const bindings = compiledRoutesOf(loadAppModule({ fullSurface: true })).map(
      (route) => route.binding,
    );
    expect(bindings.length).toBeGreaterThan(3000);
    expect(
      bindings.filter((b) =>
        /\/auth\/impersonation\/|\/support-elevation\//.test(b),
      ),
    ).toEqual([]);
  });
});
