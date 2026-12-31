import type { Server } from 'node:http';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { operatorGrantTables } from '../../auth/role-grants/authority-source.operator-grant.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { Test } from '@nestjs/testing';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CancellationTermsService } from '../../tenancy-lifecycle/cancellation-terms.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CancellationTermsController } from '../../tenancy-lifecycle/cancellation-terms.controller';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import {
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  IMPERSONATED,
  requireGuard,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** A roster signed now, naming this person with these duties. */
function rosterSource(duties: readonly string[]) {
  const from = new Date(Date.now() - 60_000);
  const to = new Date(Date.now() + 60_000);
  const fixture = rosterFixture({
    personId: PRINCIPAL_A1,
    capabilities: duties,
    issuedAt: from,
    expiresAt: to,
    entry: {
      effective_from: from.toISOString(),
      expires_at: to.toISOString(),
    },
  });
  return { current: () => Promise.resolve(fixture.current()) };
}

interface TermsAttempt {
  duties?: readonly string[];
  granted?: boolean;
  label?: boolean;
  tenant?: string;
  noStepUp?: boolean;
  impersonated?: boolean;
}

export const proveCancellationTerms: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    CancellationTermsController,
    'organizations',
    'versions',
    'draft',
    'publish',
  );
  const name = route.handler.name;
  const write = name === 'draft' || name === 'publish';
  const duty = `saas.cancellation_terms.${name === 'publish' ? 'publish' : 'draft'}`;

  const decide = async (attempt: TermsAttempt = {}) => {
    const grants = operatorGrantTables(() =>
      attempt.granted === false ? [] : [PRINCIPAL_A1],
    );
    const prisma = asPrisma({
      ...grants,
      user_roles: {
        findMany: () =>
          Promise.resolve(attempt.label ? [{ role: 'platform_admin' }] : []),
      },
      profiles: {
        ...grants.profiles,
        findFirst: () =>
          Promise.resolve({ status: 'active', archived_at: null }),
      },
    });
    const resolver = new AuthoritySourceResolver(
      prisma,
      undefined,
      undefined,
      undefined,
      rosterSource(attempt.duties ?? [duty]),
      memoryRosterMark(),
    );
    const authority = new TenancyLifecycleAuthority(
      new RoleGrantTenancyLifecycleGrants({} as never, resolver),
      { hasFreshElevation: () => Promise.resolve(!attempt.noStepUp) },
    );
    let served = 0;
    const serve = () => ({ served: ++served });
    const module = await Test.createTestingModule({
      controllers: [CancellationTermsController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: TenancyLifecycleAuthority, useValue: authority },
        {
          provide: CancellationTermsService,
          useValue: {
            schools: serve,
            versions: serve,
            draft: serve,
            publish: serve,
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          Object.assign(ctx.switchToHttp().getRequest(), {
            user: {
              sub: PRINCIPAL_A1,
              tenant_id: attempt.tenant ?? null,
              sessionId: SESSION_ID,
            },
            ...(attempt.impersonated ? IMPERSONATED : {}),
          });
          return true;
        },
      })
      .compile();
    const app = module.createNestApplication<INestApplication<Server>>();
    try {
      await app.init();
      const client = request(app.getHttpServer());
      const path = route.binding
        .split(' ')[1]
        .replace('/api/v1', '')
        .replace(':tenantId', TENANT_A)
        .replace(':versionId', '00000000-0000-4000-8000-0000000000c1');
      const response = await (write
        ? client.post(path).send({})
        : client.get(path));
      const answer = response.ok
        ? 'ADMIT'
        : [response.status, (response.body as { code?: string }).code]
            .filter(Boolean)
            .join(' ');
      return `${answer} served=${served}`;
    } finally {
      await app.close();
    }
  };

  return {
    actual: {
      positive: await decide(),
      rosterWithoutTheDuty: await decide({
        duties: ['release.manifest.admit'],
      }),
      rosterWithoutLiveGrant: await decide({ granted: false }),
      labelOnly: await decide({ granted: false, label: true }),
      schoolSession: await decide({ tenant: TENANT_A }),
      foreignSession: await decide({ tenant: TENANT_B }),
      impersonated: await decide({ impersonated: true }),
      withoutStepUp: await decide({ noStepUp: true }),
    },
    expected: {
      positive: 'ADMIT served=1',
      rosterWithoutTheDuty: '403 LIFECYCLE.OPERATION.NOT_GRANTED served=0',
      rosterWithoutLiveGrant: '403 served=0',
      labelOnly: '403 served=0',
      schoolSession: '403 served=0',
      foreignSession: '403 served=0',
      impersonated: '403 served=0',
      withoutStepUp: write
        ? '403 LIFECYCLE.STEP_UP.REQUIRED served=0'
        : 'ADMIT served=1',
    },
  };
};
