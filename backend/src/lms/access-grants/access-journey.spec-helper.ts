import { type ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { accessTables } from './access-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  attachSnapshot,
  buildAuthorizationSnapshot,
} from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  ADMIN,
  OTHER,
  PERSON,
  TENANT,
  SCHOOL,
  SIBLING,
  FOREIGN,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { LmsAccessGrantsModule } from './lms-access-grants.module';

function receiptId(body: unknown): string {
  if (
    body &&
    typeof body === 'object' &&
    'id' in body &&
    typeof body.id === 'string'
  )
    return body.id;
  throw new Error('Expected an access receipt');
}

export async function accessJourney(family: string, race?: string) {
  const w = world();
  w.db.user_roles.rows.splice(0);
  const tables = accessTables(w);
  let principal: string = PERSON;
  let school: string = SCHOOL;
  let tenant: string = TENANT;
  let support = false;
  w.seed({
    principal_id: PERSON,
    role: 'teacher',
    operations: [],
    granted_by: ADMIN,
  });
  const moduleRef = await Test.createTestingModule({
    imports: [LmsAccessGrantsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (ctx: ExecutionContext) => {
        const req = ctx.switchToHttp().getRequest<object>();
        Reflect.set(req, 'user', {
          sub: principal,
          sessionId: 'session-1',
          tenant_id: tenant,
          ...(support
            ? { actorSub: ADMIN, impersonationSessionId: 'support-1' }
            : {}),
        });
        attachSnapshot(
          req,
          await buildAuthorizationSnapshot(
            {
              user: () => Promise.resolve({ active: true, tenantId: tenant }),
              tenant: () =>
                Promise.resolve({ active: true, subscriptionActive: true }),
              grants: () => Promise.resolve([]),
              revoked: () => Promise.resolve(false),
            },
            { subjectId: principal, assurance: 'aal2', leafSchoolId: school },
          ),
        );
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalInterceptors(new IdempotencyInterceptor(w.prisma));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
  try {
    const server = app.getHttpServer() as Server;
    const list = () => request(server).get(`/lms/access/${family}`);
    const denied = (await list().expect(403)).status;
    w.nominated({ operations: [`school.named_approver.lms.${family}`] });
    const admitted = (await list().expect(200)).status;
    w.seed({
      principal_id: OTHER,
      role: 'teacher',
      operations: [],
      granted_by: ADMIN,
    });
    w.nominated({
      principal_id: OTHER,
      operations: [`school.named_approver.lms.${family}`],
    });
    const post = (path: string, data: object, key?: string) => {
      const call = request(server)
        .post(`/lms/access/${family}/${path}`)
        .send(data);
      if (key) call.set('Idempotency-Key', key);
      return call;
    };
    if (race) {
      const input = {
        intentId: randomUUID(),
        target: 'policy',
        state: 'approved',
        content: 'terms',
        reason: 'reason',
        evidence: 'evidence',
        provenance: 'source',
        from: '2026-01-01T00:00:00Z',
        until: '2100-01-01T00:00:00Z',
      };
      // Proof lost while waiting for the lock: a refusal must release the key.
      tables.lookup.enrolled = true;
      await post('drafts', input, 'idem-1').expect(403);
      expect(tables.drafts.size).toBe(0);
      tables.lookup.enrolled = false;
      const first = await post('drafts', input, 'idem-1').expect(201);
      const publish = race.startsWith('publication');
      const path = publish ? 'publication' : 'drafts';
      const body = publish
        ? { intentId: randomUUID(), draftId: receiptId(first.body) }
        : input;
      principal = publish ? OTHER : PERSON;
      const send = () => post(path, body, publish ? 'idem-2' : 'idem-1');
      if (publish) {
        tables.lookup.enrolled = true;
        await send().expect(403);
        expect(tables.published.size).toBe(0);
        tables.lookup.enrolled = false;
      }
      const receipt = await send().expect(201);
      await send().expect(201, receipt.body);
      if (race.endsWith('school')) {
        school = SIBLING;
        w.seed({
          principal_id: principal,
          organization_id: school,
          role: 'teacher',
          operations: [],
          granted_by: ADMIN,
        });
        w.nominated({
          principal_id: principal,
          organization_id: school,
          operations: [`school.named_approver.lms.${family}`],
        });
        await list().expect(200);
      } else
        tables.lookup.run = () => {
          if (race.endsWith('factor')) tables.lookup.enrolled = true;
          else w.db.access_grants.rows.splice(0);
        };
      const refusal = await send();
      expect(refusal.status).toBe(403);
      expect(refusal.text).not.toContain(receiptId(receipt.body));
      expect(tables.drafts.size).toBe(1);
      expect(tables.published.size).toBe(Number(publish));
      expect(w.db.audit_logs.rows).toHaveLength(1 + Number(publish));
      return 'denied';
    }
    const draft = async (target: object) => {
      principal = PERSON;
      const res = await post('drafts', {
        intentId: randomUUID(),
        state: 'approved',
        content: 'school terms',
        reason: 'decision',
        evidence: 'evidence',
        provenance: 'source',
        from: '2026-01-01T00:00:00Z',
        until: '2100-01-01T00:00:00Z',
        ...target,
      }).expect(201);
      const review = { intentId: randomUUID(), draftId: receiptId(res.body) };
      await post('publication', review).expect(409);
      principal = OTHER;
      return receiptId((await post('publication', review).expect(201)).body);
    };
    const policyId = await draft({ target: 'policy' });
    const subject =
      family === 'guardian_access'
        ? {
            target: 'guardian',
            guardianUserId: randomUUID(),
            materialId: randomUUID(),
            publicationVersion: 1,
            releaseProfileVersion: 'v1',
            projection: 'summary',
          }
        : { target: 'accommodation' };
    const decision = { ...subject, policyId, studentId: randomUUID() };
    await draft(decision);
    expect(tables.records).toHaveLength(1);
    expect(tables.published.size).toBe(2);
    principal = PERSON;
    school = SIBLING;
    const sibling = (await list().expect(403)).status;
    school = SCHOOL;
    tenant = FOREIGN;
    const foreign = (await list().expect(403)).status;
    tenant = TENANT;
    support = true;
    const impersonated = (await list().expect(403)).status;
    const count = tables.published.size;
    support = false;
    await draft({ ...decision, state: 'revoked' });
    expect(w.db.audit_logs.rows.map((r) => r.action)).toEqual([
      'LMS_ACCESS_DRAFT',
      'LMS_ACCESS_PUBLISH',
      'LMS_ACCESS_DRAFT',
      'LMS_ACCESS_PUBLISH',
      'LMS_ACCESS_DRAFT',
      'LMS_ACCESS_WITHDRAW',
    ]);
    w.db.audit_logs.rows.forEach((row, i) => {
      expect(row).toMatchObject({
        tenant_id: TENANT,
        school_id: tables.schoolId,
        user_id: i % 2 ? OTHER : PERSON,
        changes: { authority: `lms.${family}`, version_no: 1 },
      });
      expect(row.created_at).toBeInstanceOf(Date);
      expect(JSON.stringify(row)).not.toContain('school terms');
    });
    return [denied, admitted, count, sibling, foreign, impersonated].join(':');
  } finally {
    await app.close();
  }
}
