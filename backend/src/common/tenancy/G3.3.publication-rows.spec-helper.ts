/** INV-TENANCY-099: the governed catalogue source rows (J138, J192). The real
 * routes, guards and publication mechanism run; only the session is supplied
 * and only the database is in memory. Holders have stored grants and no role
 * label. */
import { randomUUID } from 'node:crypto';
import { ValidationPipe, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  at,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { GovernedCatalogueSourcesModule } from '../../integrations/governed-catalogue-sources.module';
import { ProviderContractSourcesController } from '../../integrations/provider-contract-sources.controller';
import { VideoEvidenceSourcesController } from '../../integrations/video-evidence-sources.controller';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { catalogueDatabase } from '../../wiring/wave-l.catalogue-db.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const SECOND = '50000000-0000-4000-8000-000000000002';
const FIRST = '50000000-0000-4000-8000-000000000001';
const VIDEO_FAMILY = 'lms.video_provider_evidence';

interface Caller {
  sub: string;
  tenant_id?: string;
  actorSub?: string;
}

async function boot() {
  const db = catalogueDatabase();
  db.w.db.user_roles.rows.length = 0;
  const grantIds = new Map<string, string>();
  const grant = (over: Record<string, unknown>) =>
    db.w.seed({ effective_from: at(-1), effective_to: null, ...over });
  for (const principal of [FIRST, SECOND]) {
    db.w.db.profiles.rows.push({
      id: principal,
      tenant_id: null,
      status: 'active',
    });
    grantIds.set(
      principal,
      String(
        grant({
          tenant_id: null,
          organization_id: null,
          scope_kind: 'PLATFORM',
          role: 'platform_operator',
          principal_id: principal,
        }).id,
      ),
    );
  }
  for (const principal of [PERSON, OTHER]) {
    grant({ role: 'teacher', principal_id: principal });
    grantIds.set(
      principal,
      String(
        db.w.nominated({
          principal_id: principal,
          operations: [approverOperation(VIDEO_FAMILY)],
        }).id,
      ),
    );
  }
  Object.assign(db.w.db.profiles, {
    findUnique: ({ where }: { where: { id: string } }) =>
      Promise.resolve(
        db.w.db.profiles.rows.find((row) => row.id === where.id) ?? null,
      ),
  });
  const session: { caller: Caller } = { caller: { sub: FIRST } };
  const moduleRef = await Test.createTestingModule({
    imports: [GovernedCatalogueSourcesModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Caller }>().user =
          session.caller;
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { db, app, session, grantIds };
}

const envelope = {
  sourceRef: 'source-a',
  sourceVersion: 1,
  publicationVersion: 1,
  provenanceRef: 'provenance-a',
  reason: 'Imported for review',
  effectiveFrom: '2000-01-01T00:00:00.000Z',
  effectiveTo: '2100-01-01T00:00:00.000Z',
};
const CONTRACT = {
  ...envelope,
  providerOperation: 'test.payment',
  callbackClass: 'payment',
  algorithm: 'hmac-sha256',
  replayWindowSeconds: 300,
  payloadMaxBytes: 1024,
};
const VIDEO = {
  ...envelope,
  operation: 'schedule',
  providerRef: 'provider-a',
  countryCode: 'KE',
  killSwitchTripped: false,
};
const DECISION = {
  decision: 'reviewed',
  reviewRef: 'review-a',
  reason: 'Checked against the record',
};

interface Attempt {
  siblingSchool?: boolean;
  foreignTenant?: boolean;
  impersonated?: boolean;
  revoked?: boolean;
  own?: boolean;
}

type Method = 'stage' | 'read' | 'decide' | 'publish';

async function attemptOnce(
  method: Method,
  video: boolean,
  attempt: Attempt,
): Promise<string> {
  const { db, app, session, grantIds } = await boot();
  const [author, reviewer] = video ? [PERSON, OTHER] : [FIRST, SECOND];
  const as = (sub: string): Caller =>
    video ? { sub, tenant_id: TENANT } : { sub };
  const base = (school: string) =>
    video
      ? `/integrations/video/schools/${school}/evidence-sources`
      : '/platform/provider-contracts/sources';
  const send = (path: string, body: object) =>
    request(app.getHttpServer() as App)
      .post(path)
      .set('Idempotency-Key', randomUUID())
      .send({ intent_id: randomUUID(), ...body });
  const one = (school: string) => `${base(school)}/source-a/versions/1`;
  const draft = video ? VIDEO : CONTRACT;
  if (method !== 'stage') {
    session.caller = as(author);
    await send(base(SCHOOL), draft).expect(201);
  }
  if (method === 'publish') {
    session.caller = as(reviewer);
    await send(`${one(SCHOOL)}/decisions`, DECISION).expect(201);
  }
  const actor = attempt.own
    ? author
    : method === 'stage' || method === 'publish'
      ? author
      : reviewer;
  session.caller = {
    ...as(actor),
    ...(attempt.foreignTenant && { tenant_id: video ? FOREIGN : TENANT }),
    ...(attempt.impersonated && { actorSub: 'support-admin' }),
  };
  if (attempt.revoked) {
    const grant_id = grantIds.get(actor);
    if (video)
      db.w.db.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id,
      });
    else db.w.db.platform_grant_revocations.rows.push({ grant_id });
  }
  const school = attempt.siblingSchool ? SIBLING : SCHOOL;
  const before = db.effects();
  const sent =
    method === 'stage'
      ? send(base(school), draft)
      : method === 'read'
        ? request(app.getHttpServer() as App).get(one(school))
        : method === 'decide'
          ? send(`${one(school)}/decisions`, DECISION)
          : send(`${one(school)}/publications`, {});
  const response = await sent;
  const answer = `${response.status} effects=${db.effects() - before}`;
  await app.close();
  return answer;
}

export const proveCatalogueSource: Prover = async (route) => {
  const video = route.controller === VideoEvidenceSourcesController;
  requireGuard(route, SupabaseGuard);
  requireGuard(
    route,
    video ? ApproverPathSchoolGuard : PlatformOperatorGrantGuard,
  );
  const methods = ['stage', 'read', 'decide', 'publish'] as const;
  if (video) requireHandler(route, VideoEvidenceSourcesController, ...methods);
  else requireHandler(route, ProviderContractSourcesController, ...methods);
  const method = route.handler.name as Method;
  const admitted = method === 'read' ? '200 effects=0' : '201 effects=1';
  const cases: Record<string, Attempt> = {
    positive: {},
    ...(video && {
      siblingSchool: { siblingSchool: true },
      foreignTenant: { foreignTenant: true },
    }),
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(method === 'decide' && { ownWork: { own: true } }),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await attemptOnce(method, video, attempt);
  return {
    actual,
    expected: {
      positive: admitted,
      ...(video && {
        siblingSchool: '409 effects=0',
        foreignTenant: '409 effects=0',
      }),
      impersonated: '403 effects=0',
      afterRevocation: `${video ? '409' : '403'} effects=0`,
      ...(method === 'decide' && { ownWork: '409 effects=0' }),
    },
  };
};
