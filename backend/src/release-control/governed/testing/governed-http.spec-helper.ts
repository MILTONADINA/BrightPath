/**
 * TEST support: mounts one governed-record controller with the real validation
 * pipe and a stand-in principal, and asks the real release guard about each of
 * its routes in a release runtime.
 */
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Provider,
  Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { requestSnapshotReads } from '../../../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { PrismaService } from '../../../prisma/prisma.service';
import { ReleaseAdmissionGuard } from '../../../common/guards/release-admission.guard';
import { BrightPathValidationPipe } from '../../../common/validation/brightpath-validation.pipe';

/** The request facts the two authentication guards would have set. */
export interface Principal {
  user: { sub: string; tenant_id?: string };
  organizationScope?: { tenantWide: boolean; organizationIds: string[] };
}

/**
 * The stored rows the REAL role guard reads for the signed-in stand-in, asked
 * on every request. ROLE-LABEL CASES: these routes admit a role row (a school
 * `admin`, or a tenant-less `platform_admin` with a live operator grant).
 */
function roleStore(principal: () => Principal) {
  const tenant = () => principal().user.tenant_id ?? null;
  const labels = () => {
    const reach = principal().organizationScope;
    if (tenant() === null)
      return [
        { role: 'platform_admin', tenant_id: null, organization_id: null },
      ];
    const schools = reach?.tenantWide ? [null] : (reach?.organizationIds ?? []);
    return schools.map((organization_id) => ({
      role: 'admin',
      tenant_id: tenant(),
      organization_id,
    }));
  };
  const reads = requestSnapshotReads();
  return {
    ...reads,
    profiles: {
      findUnique: jest.fn(() =>
        Promise.resolve({ tenant_id: tenant(), status: 'active' }),
      ),
      findMany: jest.fn(() =>
        Promise.resolve([
          { id: principal().user.sub, status: 'active', archived_at: null },
        ]),
      ),
    },
    user_roles: { findMany: jest.fn(() => Promise.resolve(labels())) },
    access_grants: {
      findMany: jest.fn(() =>
        Promise.resolve(
          tenant() === null
            ? [{ id: 'operator-grant', principal_id: principal().user.sub }]
            : [],
        ),
      ),
    },
    // No school row is named by its school id in these cases.
    schools: { findMany: jest.fn(() => Promise.resolve([])) },
    platform_grant_revocations: {
      findMany: jest.fn(() => Promise.resolve([])),
    },
  };
}

export async function governedApp(
  controller: Type<unknown>,
  providers: Provider[],
  principal: () => Principal,
): Promise<INestApplication> {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      Object.assign(context.switchToHttp().getRequest(), principal());
      return true;
    },
  };
  const own = providers.find(
    (each) => 'provide' in each && each.provide === PrismaService,
  ) as { useValue?: object } | undefined;
  const module = await Test.createTestingModule({
    controllers: [controller],
    providers: [
      ...providers.filter((each) => each !== own),
      {
        provide: PrismaService,
        // The spec's own tables win over the guard's defaults.
        useValue: { ...roleStore(principal), ...(own?.useValue ?? {}) },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

/** Routes of the controller that a production runtime would serve (none). */
export async function servedInRelease(
  controller: Type<unknown>,
): Promise<string[]> {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const guard = new ReleaseAdmissionGuard(new Reflector());
  const routes = Object.entries(
    Object.getOwnPropertyDescriptors(controller.prototype),
  );
  const served: string[] = [];
  try {
    for (const [name, descriptor] of routes) {
      const handler: unknown = descriptor.value;
      if (name === 'constructor' || typeof handler !== 'function') continue;
      const context = new ExecutionContextHost([], controller, handler);
      try {
        await guard.canActivate(context);
        served.push(name);
      } catch {
        // refused: the expected outcome
      }
    }
  } finally {
    process.env.NODE_ENV = saved;
  }
  return served;
}
