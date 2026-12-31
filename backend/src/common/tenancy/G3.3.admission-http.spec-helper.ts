/** INV-TENANCY-099: exercise the compiled route up to its first domain access. */
import {
  type ExecutionContext,
  type Provider,
  type Type,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';
import {
  requireGuard,
  SESSION_ID,
  type RowResult,
} from './G3.3.row-kit.spec-helper';

export const RESOURCE = '40000000-0000-4000-8000-000000000001';
export type Attempt =
  'positive' | 'noGrant' | 'foreign' | 'impersonated' | 'afterRevocation';

export async function scenarios(
  run: (attempt: Attempt) => Promise<string>,
): Promise<RowResult> {
  const actual: Record<string, string> = {};
  const expected = {
    positive: 'ADMIT',
    noGrant: '403',
    foreign: '403',
    impersonated: '403',
    afterRevocation: '403',
  };
  for (const attempt of Object.keys(expected) as Attempt[])
    actual[attempt] = await run(attempt);
  return { actual, expected };
}

export async function admission(
  route: CompiledRoute,
  attempt: Attempt,
  fixture: {
    controller: Type<unknown>;
    prisma: object;
    providers: Provider[];
    principal: string;
    tenant: string | null;
    school?: string;
    reached: jest.Mock;
  },
) {
  requireGuard(route, SupabaseGuard);
  expect(route.controller).toBe(fixture.controller);
  const user = {
    sub: fixture.principal,
    tenant_id: fixture.tenant,
    sessionId: SESSION_ID,
    ...(attempt === 'impersonated'
      ? { actorSub: 'support-1', impersonationSessionId: 'imp-1' }
      : {}),
  };
  const ref = await Test.createTestingModule({
    controllers: [fixture.controller],
    providers: [
      { provide: PrismaService, useValue: fixture.prisma },
      ...fixture.providers,
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = user;
        return true;
      },
    })
    .compile();
  const app = ref.createNestApplication();
  try {
    await app.init();
    const [verb, binding] = route.binding.split(' ');
    const path = binding
      .replace(/^\/api\/v1/, '')
      .replace(':organizationId', fixture.school ?? RESOURCE)
      .replace(':tenantId', fixture.tenant ?? RESOURCE)
      .replace(':locale', 'sw-KE')
      .replace(':id', RESOURCE);
    const client = request(
      app.getHttpServer() as Parameters<typeof request>[0],
    );
    const scope = fixture.school ? { organization_id: fixture.school } : {};
    const response =
      verb === 'GET'
        ? await client.get(path).query(scope)
        : await client
            .post(path)
            .set('Idempotency-Key', 'idem-0001')
            .send({
              ...scope,
              intent_id: RESOURCE,
              ...(route.handler.name === 'admit' ? { manifest: '{}' } : {}),
            });
    if (fixture.reached.mock.calls.length) {
      expect(fixture.reached).toHaveBeenCalledTimes(1);
      expect([200, 201]).toContain(response.status);
      return 'ADMIT';
    }
    return String(response.status);
  } finally {
    await app.close();
  }
}
