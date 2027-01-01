/**
 * features/feature-24, SV-AC6 (PROVISIONAL), over HTTP: the real second-factor
 * guard runs in front of the real lifecycle module and its operator guard,
 * service and port over a stored grant row. Only the identity step is a
 * stand-in; the proof is the provider elevation row of that session.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import { openFence } from './locale-policy-variant-lifecycle.scenarios.spec-helper';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';
import { memoryDb } from './locale-policy-memory-db.spec-helper';

const BASE = '/platform/institution-schema-variants';

const draftBody = () => ({
  intent_id: `intent-${randomUUID()}`,
  kind: 'curriculum',
  code: `C${randomUUID().slice(0, 8)}`,
  name: 'Example schema',
  version: '1',
  institution_types: ['PRIMARY'],
  availability: 'admitted',
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'synthetic test record',
});

async function world(proven: boolean) {
  const memory = memoryDb({
    institution_schema_variants: [['kind', 'code', 'version']],
    institution_schema_variant_publications: [
      ['draft_id'],
      ['supersedes_variant_id'],
    ],
    locale_policy_control_intents: [['actor_id', 'operation', 'intent_id']],
  });
  const prisma = await prismaStub(memory.db);
  const operator = randomUUID();
  await memory.db.profiles.create({
    data: { id: operator, tenant_id: null },
  });
  await memory.db.access_grants.create({
    data: {
      id: randomUUID(),
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      principal_id: operator,
      granted_by: randomUUID(),
      operations: [],
      purposes: [],
      mfa_condition: 'NONE',
      delegable: false,
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 3_600_000),
      effective_to: null,
    },
  });
  const snapshot = requestSnapshotReads({
    tenantId: null,
    elevations: proven
      ? [{ factor_id: 'f1', elevated_at: new Date(), principal_epoch: 1 }]
      : [],
  });
  const module = await Test.createTestingModule({
    imports: [LocalePolicyLifecycleModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(LocalePolicyWriteFence)
    .useValue(openFence)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app: INestApplication = module.createNestApplication();
  // The session stand-in runs first, then the real second-factor guard, as
  // the global guards of the application do.
  app.useGlobalGuards(
    {
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: operator,
          sessionId: 'provider-session',
        };
        return true;
      },
    },
    new MfaPolicyGuard(new Reflector(), snapshot as never),
  );
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return {
    app,
    memory,
    post: (path: string, body: object) =>
      request(app.getHttpServer() as never)
        .post(path)
        .send(body),
  };
}

describe('second factor on the schema variant writes (SV-AC6)', () => {
  it('refuses draft and publish without a current proof and writes nothing', async () => {
    const w = await world(false);
    for (const res of [
      await w.post(`${BASE}/drafts`, draftBody()),
      await w.post(`${BASE}/drafts/${randomUUID()}/publish`, {
        intent_id: `intent-${randomUUID()}`,
        decision_ref: 'DEC-TEST',
      }),
    ]) {
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).toContain('MFA_REQUIRED');
    }
    expect(
      await w.memory.db.institution_schema_variant_drafts.findMany({}),
    ).toHaveLength(0);
    await w.app.close();
  });

  it('admits the draft with the proof of this session', async () => {
    const w = await world(true);
    await w.post(`${BASE}/drafts`, draftBody()).expect(201);
    expect(
      await w.memory.db.institution_schema_variant_drafts.findMany({}),
    ).toHaveLength(1);
    await w.app.close();
  });
});
