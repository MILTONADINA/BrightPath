/** Amendment 7 transport through real control authentication and D-CP-8 effect. */
import { ValidationPipe, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import type { Prisma } from '@prisma/client';
import {
  controlPlaneHttpSession,
  P10_ACTOR,
} from './testing/control-plane-http.fixtures';
import {
  ctx,
  doc,
  membership,
  fakeTx,
} from './testing/cohort-route.spec-helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  CONTROL_PLANE_V4_OPERATIONS,
  COHORT_CHANGE_ROUTE_ID,
} from './boot-policy-v4.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from './boot-policy-v3.helper';
import { scheduledObservation } from './testing/scheduled-admission.spec-helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { cohortChangeIdempotencyKey } from './release-authority-control-document.helper';
import { ReleaseAuthorityCohortController } from './release-authority-cohort.controller';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

async function fixture(version = 4) {
  const session = controlPlaneHttpSession();
  const db = fakeTx();
  const members = membership('10000000-0000-4000-8000-00000000000a');
  const document = doc(members);
  const intent = cohortChangeIdempotencyKey(
    deploymentTargetKey(ctx.target),
    'pilot',
    1,
    sha256Digest(document),
  );
  const policy = {
    ...ctx.policy,
    schema: version === 4 ? BOOT_POLICY_V4_SCHEMA : BOOT_POLICY_V3_SCHEMA,
    runtime: {
      profile_contract_digest: sha256Digest('profile'),
      bootstrap_baseline_digest: sha256Digest('baseline'),
      bootstrap_contract_digest: sha256Digest('contract'),
    },
    control_plane_operations:
      version === 4 ? CONTROL_PLANE_V4_OPERATIONS : CONTROL_PLANE_V3_OPERATIONS,
  };
  const bytes = JSON.stringify(policy);
  const observation = scheduledObservation();
  const observed = {
    ...observation,
    catalogue_ids: new Set([
      ...observation.catalogue_ids,
      COHORT_CHANGE_ROUTE_ID,
    ]),
  };
  const verified = verifyInstalledBootPolicy(
    bytes,
    sha256Digest(bytes),
    observed,
  );
  expect(verified).toMatchObject({ ok: true });
  let owner = true;
  let elevated = true;
  let lookup = false;
  const consume = jest.fn(async () => elevated);
  const prisma = asPrisma({
    $transaction: async (
      body: (tx: Prisma.TransactionClient) => Promise<unknown>,
    ) => body(db.tx),
    release_authority_audit: db.tx.release_authority_audit,
    release_authority_cohort_revisions:
      db.tx.release_authority_cohort_revisions,
  });
  jest
    .spyOn(db.tx.release_authority_audit, 'findUnique')
    .mockResolvedValue(null);
  jest
    .spyOn(db.tx.release_authority_cohort_revisions, 'findFirst')
    .mockImplementation(async ({ where }) => {
      if (where?.idempotency_key) {
        return (
          db.db.revisions.find((row) =>
            Object.entries(where).every(
              ([column, value]) => row[column] === value,
            ),
          ) ?? null
        );
      }
      return db.db.revisions[0] ?? null;
    });
  const service = new ReleaseAuthorityControlService(
    { admitArtifact: jest.fn(), admitProfile: jest.fn() },
    new ReleaseAuthorityStore(prisma),
    {
      session: async () => ({
        principal: P10_ACTOR,
        owner,
        platform_operator: true,
        mfa_stepped_up: elevated,
        channel: 'BFF',
        csrf_verified: true,
        rate_limit_allowed: true,
        idempotency_key: intent,
        evidence_digest: lookup ? sha256Digest(intent) : sha256Digest(document),
      }),
      context: async () =>
        verified.ok ? { ...ctx, policy: verified.policy } : null,
      consume,
    },
    new ReleaseAuthorityControlStore(prisma),
  );
  const module = await Test.createTestingModule({
    controllers: [
      ReleaseAuthorityCohortController,
      ReleaseAuthorityControlController,
    ],
    providers: [{ provide: ReleaseAuthorityControlService, useValue: service }],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context
          .switchToHttp()
          .getRequest<AuthenticatedRequest & { method: string }>();
        req.user = await session.authenticator.authenticate('test-handle-1');
        lookup = req.method === 'GET';
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return {
    app,
    db,
    consume,
    body: {
      actor_ref: P10_ACTOR,
      document,
      membership: members,
      intent_id: intent,
    },
    setOwner: (value: boolean) => {
      owner = value;
    },
    setElevated: (value: boolean) => {
      elevated = value;
    },
  };
}
const path = '/api/v1/release-authority/cohorts/changes';
it('v4 owner + bound elevation + signed document commits and supports readable read-back', async () => {
  const f = await fixture();
  try {
    const out = await request(f.app.getHttpServer())
      .post(path)
      .send(f.body)
      .expect(201);
    expect(out.body).toMatchObject({
      outcome: 'COMMITTED',
      revision: 1,
      generation: 6,
    });
    expect(f.db.db.written).toHaveLength(1);
    expect(f.consume).toHaveBeenCalledTimes(1);
    const read = await request(f.app.getHttpServer())
      .get(`/api/v1/release-authority/intents/${f.body.intent_id}`)
      .expect(200);
    expect(read.body).toMatchObject({
      outcome: 'REPLAYED',
      effect_id: out.body.effect_id,
      generation: 6,
      state: 'COHORT_CHANGED',
    });
    const store = new ReleaseAuthorityStore(f.db.tx);
    expect(
      await store.lookupIntent(
        deploymentTargetKey(ctx.target),
        f.body.intent_id,
        'other-actor',
      ),
    ).toMatchObject({ outcome: 'REFUSED', code: 'INTENT_NOT_ACCESSIBLE' });
    expect(
      await store.lookupIntent('other-target', f.body.intent_id, P10_ACTOR),
    ).toMatchObject({ outcome: 'REFUSED', code: 'INTENT_NOT_ACCESSIBLE' });
  } finally {
    await f.app.close();
  }
});
it.each([
  'v3',
  'missing elevation',
  'membership mismatch',
  'non-owner',
  'unreadable intent',
  'wrong intent',
  'actor mismatch',
  'client signer',
])('refuses %s before any effect', async (kind) => {
  const f = await fixture(kind === 'v3' ? 3 : 4);
  try {
    if (kind === 'missing elevation') f.setElevated(false);
    if (kind === 'non-owner') f.setOwner(false);
    const body = { ...f.body };
    if (kind === 'membership mismatch') body.membership = '[]';
    if (kind === 'unreadable intent') body.intent_id = 'not-readable';
    if (kind === 'wrong intent')
      body.intent_id = sha256Digest('different intent');
    if (kind === 'actor mismatch') body.actor_ref = 'other-actor';
    const sent =
      kind === 'client signer' ? { ...body, signer_class: 'ROOT' } : body;
    const out = await request(f.app.getHttpServer()).post(path).send(sent);
    const expectedStatus = ['unreadable intent', 'client signer'].includes(kind)
      ? 400
      : kind === 'wrong intent'
        ? 404
        : 403;
    expect(out.status).toBe(expectedStatus);
    if (kind === 'actor mismatch')
      expect(out.body.code).toBe('RELEASE_AUTHORITY_ACTOR_MISMATCH');
    expect(f.db.db.written).toEqual([]);
    expect(f.db.db.revisions).toEqual([]);
    expect(f.db.db.fence.generation).toBe(5n);
    expect(f.consume).not.toHaveBeenCalled();
  } finally {
    await f.app.close();
  }
});
