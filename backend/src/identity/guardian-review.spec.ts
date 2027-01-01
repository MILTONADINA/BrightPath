import { randomUUID } from 'node:crypto';
import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { SessionSecondFactorModule } from '../auth/role-grants/session-second-factor';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  SCHOOL_A,
  SCHOOL_B,
  T1,
} from '../messages/direct-message-proof.spec-helper';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from '../locale-policy/locale-policy-pglite.spec-helper';
import {
  GuardianAccessPausedController,
  GuardianReviewController,
} from './guardian-review.controller';
import { GuardianReviewService } from './guardian-review.service';
import { recheckOutboxRow } from '../communication/outbox/comm-outbox-recheck.helper';
import { resolveInvoiceReminderContacts } from '../finance/finance-reminder-delivery.helper';
import { assertReportCardRecipient } from '../notifications/report-card-email-authz.helper';
import { dispatchCommunicationRecipients } from '../communication/communications-dispatch.helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { refuseLinkedGuardian } from '../guardians/guardian-review-required';
import { computeLeaveCustodyFingerprint } from '../boarding/boarding-custody-fingerprint.helper';
import { recordHandover } from '../boarding/boarding-handover.helper';
import { disputeRecipientAuthorization } from '../boarding/boarding-recipient-dispute.helper';
import { TransportHandoverAuthoritiesService } from '../transport/transport-handover-authorities.service';
import { loadAuthoritiesLocked } from '../transport/transport-authorities.helper';
import { heldContacts } from './guardian-hold-recipient.helper';
import { ConversationsParentTeacherController } from '../messages/conversations-parent-teacher.controller';
import { ConversationsParentTeacherService } from '../messages/conversations-parent-teacher.service';
import { GuardiansLinksController } from '../guardians/guardians-links.controller';
import { GuardiansLinksService } from '../guardians/guardians-links.service';
import { GuardiansService } from '../guardians/guardians.service';

// P3-34 on the whole migration chain: real SQL, triggers and school guard. The
// session is stubbed; reviewer nomination and membership are stored grants.

const uid = (n: number) =>
  `3${String(n).padStart(7, '0')}-0000-4000-8000-000000000000`;
const HOLDER = uid(1);
const SECOND = uid(2);
const THIRD = uid(3);
const PARENT = uid(4);
const NOBODY = uid(5);
const STUDENT = uid(11);
const OTHER_STUDENT = uid(12);
const GUARDIAN = uid(21);
const LINK = uid(31);
const OTHER_LINK = uid(32);
const RELATION = uid(41);

describe('P3-34 guardian hold', () => {
  let db: LifecycleDatabase;
  let app: INestApplication;
  let proof: 'missing' | 'expired' | 'live' = 'live';
  let session = { sub: HOLDER, tenant_id: T1, actorSub: '' };
  const url = `/identity/schools/${SCHOOL_A}/guardian-reviews`;

  const sql = (text: string) => db.prisma.$executeRawUnsafe(text);
  const count = async (table: string, where: string) =>
    (
      await db.prisma.$queryRawUnsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM public.${table} WHERE ${where}`,
      )
    )[0].n;
  const links = () => count('student_guardians', `student_id='${STUDENT}'`);
  const as = (sub: string) => (session = { ...session, sub, actorSub: '' });
  const list = (view = 'cases') =>
    request(app.getHttpServer()).get(`${url}?view=${view}`);
  const post = (body: object) =>
    request(app.getHttpServer())
      .post(url)
      .send({ intent_id: randomUUID(), ...body });
  const reason = { reason: 'custody_dispute', evidence: 'Court letter seen' };
  const pair = {
    learner_id: STUDENT,
    party_type: 'guardian',
    party_id: GUARDIAN,
  };
  const hold = () => post({ action: 'hold', ...pair, ...reason });
  const current = async () => {
    as(THIRD);
    const res = await list().expect(200);
    return res.body.items[0] as { case_id: string; version: number };
  };
  const act = async (who: string, action: string, extra: object = {}) => {
    const c = await current();
    as(who);
    // Wrapped: awaiting a bare request would send it before `.expect`.
    return {
      req: post({
        action,
        case_id: c.case_id,
        expected_version: c.version,
        ...extra,
      }),
    };
  };

  beforeAll(async () => {
    db = await startLifecycleDatabase();
    const module = await Test.createTestingModule({
      imports: [SessionSecondFactorModule],
      controllers: [
        GuardianReviewController,
        GuardianAccessPausedController,
        ConversationsParentTeacherController,
        GuardiansLinksController,
      ],
      providers: [
        GuardiansLinksService,
        GuardiansService,
        ConversationsParentTeacherService,
        GuardianReviewService,
        { provide: PrismaService, useValue: db.prisma },
        NamedApproverService,
        MfaPolicyGuard,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = session;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.use((req: object, _res: object, next: () => void) => {
      const snapshot = {
        kind: 'request',
        subjectId: session.sub,
        tenantId: session.tenant_id,
        principalTenantId: session.tenant_id,
        leafSchoolId: SCHOOL_A,
        userActive: true,
        tenantActive: true,
        subscriptionActive: true,
        assurance: 'aal1' as const,
        revoked: false,
        capabilities: new Set<string>(),
        takenAt: new Date().toISOString(),
        roleRows: [],
        mfa: {
          sessionProven: proof === 'live',
          hasVerifiedFactor: proof !== 'missing',
          factor: proof === 'live' ? { verifiedAtMs: Date.now() } : null,
        },
      };
      attachSnapshot(req, snapshot);
      next();
    });
    app.useGlobalGuards(module.get(MfaPolicyGuard));
    app.useGlobalInterceptors(new IdempotencyInterceptor(db.prisma));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    await sql(
      `INSERT INTO tenants (id,name,type,slug,country_code) VALUES ('${T1}','One','school','one','KE')`,
    );
    for (const id of [SCHOOL_A, SCHOOL_B])
      await db.prisma.$transaction([
        db.prisma.$executeRawUnsafe(
          `INSERT INTO organizations (id,tenant_id,name,type) VALUES ('${id}','${T1}','S ${id.slice(-1)}','school')`,
        ),
        db.prisma.$executeRawUnsafe(
          `INSERT INTO schools (tenant_id,organization_id,name) VALUES ('${T1}','${id}','S ${id.slice(-1)}')`,
        ),
      ]);
    for (const [i, id] of [HOLDER, SECOND, THIRD, PARENT].entries()) {
      await sql(
        `INSERT INTO auth.users (id,email) VALUES ('${id}','p${i}@example.test') ON CONFLICT (id) DO NOTHING`,
      );
      await sql(
        `INSERT INTO users (id,tenant_id,email,first_name,last_name) VALUES ('${id}','${T1}','p${i}@example.test','P','${i}') ON CONFLICT (id) DO NOTHING`,
      );
      await sql(
        `INSERT INTO profiles (id,tenant_id,email,full_name) VALUES ('${id}','${T1}','p${i}@example.test','Person ${i}')
         ON CONFLICT (id) DO UPDATE SET tenant_id=excluded.tenant_id, full_name=excluded.full_name`,
      );
      await sql(
        `WITH nomination AS (INSERT INTO access_grants (principal_id,tenant_id,organization_id,scope_kind,role,operations,effective_from,effective_to,mfa_condition,status,granted_by,intent_id,request_digest,grant_key)
         VALUES ('${id}','${T1}','${SCHOOL_A}','SCHOOL',NULL,ARRAY['school.named_approver.guardian_review'],now() - interval '1 day',now()+interval '1 day','NONE','ACTIVE','${NOBODY}','${randomUUID()}',repeat('a',64),repeat('${i + 4}',64)) RETURNING *)
         INSERT INTO access_grant_events (tenant_id,organization_id,grant_id,kind,to_version,effective_at,actor_id,intent_id,request_digest,reason)
         SELECT tenant_id,organization_id,id,'ISSUED',1,effective_from,granted_by,intent_id,request_digest,'Review duty' FROM nomination`,
      );
      await sql(
        `INSERT INTO access_grants (principal_id,tenant_id,organization_id,scope_kind,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
         VALUES ('${id}','${T1}','${SCHOOL_A}','SCHOOL','teacher',ARRAY['students.read'],now() - interval '1 day','ACTIVE','${NOBODY}','${randomUUID()}',repeat('a',64),repeat('${i}',64))`,
      );
    }
    for (const [i, id] of [STUDENT, OTHER_STUDENT].entries())
      await sql(
        `INSERT INTO students (id,tenant_id,organization_id,admission_number,first_name,last_name,date_of_birth,gender)
         VALUES ('${id}','${T1}','${SCHOOL_A}','A${i}','Lea','Rner${i}','2015-01-01','female')`,
      );
    await sql(
      `INSERT INTO guardians (id,tenant_id,user_id,first_name,last_name,phone_primary) VALUES ('${GUARDIAN}','${T1}','${PARENT}','Gua','Rdian','0700')`,
    );
  }, 600_000);

  beforeEach(async () => {
    proof = 'live';
    as(HOLDER);
    // The history is append-only; the reset lifts that for the test only.
    for (const t of ['guardian_link_case_events', 'guardian_link_held_rows'])
      await sql(`ALTER TABLE ${t} DISABLE TRIGGER USER`);
    await sql(`TRUNCATE guardian_link_cases CASCADE`);
    await sql(`DELETE FROM student_guardians`);
    await sql(
      `ALTER TABLE transport_handover_authorities DISABLE TRIGGER USER`,
    );
    await sql(`DELETE FROM transport_handover_authorities`);
    await sql(`ALTER TABLE transport_handover_authorities ENABLE TRIGGER USER`);
    await sql(`ALTER TABLE guardians DISABLE TRIGGER USER`);
    await sql(`DELETE FROM guardians WHERE id <> '${GUARDIAN}'`);
    await sql(
      `UPDATE guardians SET user_id='${PARENT}',phone_primary='0700',phone_secondary=NULL,email=NULL WHERE id='${GUARDIAN}'`,
    );
    await sql(`ALTER TABLE guardians ENABLE TRIGGER USER`);
    for (const [link, student] of [
      [LINK, STUDENT],
      [OTHER_LINK, OTHER_STUDENT],
    ])
      await sql(
        `INSERT INTO student_guardians (id,tenant_id,student_id,guardian_id,relationship,is_primary_contact,can_pickup)
         VALUES ('${link}','${T1}','${student}','${GUARDIAN}','mother',true,false)`,
      );
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  it.each(['missing', 'expired'] as const)(
    'H4 requires session proof before review and replay: %s',
    async (state) => {
      const body = {
        action: 'hold',
        ...pair,
        ...reason,
        intent_id: randomUUID(),
      };
      proof = state;
      await list().expect(403);
      await post(body).expect(403);
      expect(await links()).toBe(1);
      proof = 'live';
      await post(body).expect(200);
      await post(body).expect(200);
      expect(await count('guardian_link_case_events', 'true')).toBe(1);
      proof = state;
      await post(body).expect(403);
      as(SECOND);
      await post({
        action: 'lift',
        case_id: body.intent_id,
        expected_version: 1,
      }).expect(403);
    },
  );

  it.each(['nomination', 'staff', 'transfer'])(
    'AC1 rechecks %s on both replay paths',
    async (change) => {
      const body = {
        action: 'hold',
        ...pair,
        ...reason,
        intent_id: randomUUID(),
      };
      const keyed = () => post(body).set('Idempotency-Key', `idem-${change}`);
      const switchAccess = async (allowed: boolean) => {
        if (change === 'transfer') {
          await sql(
            `UPDATE students SET organization_id='${allowed ? SCHOOL_A : SCHOOL_B}' WHERE id='${STUDENT}'`,
          );
          return;
        }
        await sql('ALTER TABLE access_grants DISABLE TRIGGER USER');
        try {
          await sql(`UPDATE access_grants SET effective_from=now() ${allowed ? '-' : '+'} interval '1 hour'
          WHERE principal_id='${HOLDER}' AND organization_id='${SCHOOL_A}' AND role IS ${change === 'staff' ? 'NOT ' : ''}NULL`);
        } finally {
          await sql('ALTER TABLE access_grants ENABLE TRIGGER USER');
        }
      };
      try {
        if (change === 'nomination') {
          await switchAccess(false);
          await keyed().expect(403);
          await switchAccess(true);
        }
        await keyed().expect(200);
        await post(body).expect(200, { outcome: 'held' });
        await switchAccess(false);
        for (const send of [keyed, () => post(body)]) {
          for (let i = 0; i < 2; i++)
            await send().expect(change === 'transfer' ? 409 : 403);
        }
        expect(
          await count(
            'guardian_link_case_events',
            `intent_id='${body.intent_id}'`,
          ),
        ).toBe(1);
      } finally {
        await switchAccess(true);
      }
    },
  );

  it('AC1 a refused link lookup releases the reserved key before any write', async () => {
    const body = {
      action: 'hold',
      ...pair,
      ...reason,
      intent_id: randomUUID(),
      party_id: SECOND_RECORD,
    };
    const send = () => post(body).set('Idempotency-Key', 'idem-lookup');
    await record(SECOND_RECORD, null, null);
    await send().expect(409);
    await send().expect(409);
    expect(await count('guardian_link_case_events', 'true')).toBe(0);
    await sql(linkSql(SECOND_RECORD));
    await send().expect(200, { outcome: 'held' });
    expect(await count('guardian_link_case_events', 'true')).toBe(1);
  });

  it('H4 withdrawal preserves proposer history', async () => {
    await hold().expect(200);
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    await (await act(SECOND, 'withdraw')).req.expect(200);
    await (await act(SECOND, 'lift')).req.expect(403);
    await (await act(THIRD, 'lift')).req.expect(200);
  });

  it('H1 responsibility follows the learner', async () => {
    await hold().expect(200);
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    const c = await current();
    try {
      await sql(
        `UPDATE students SET organization_id='${SCHOOL_B}' WHERE id='${STUDENT}'`,
      );
      expect((await list().expect(200)).body.items).toEqual([]);
      await post({
        action: 'confirm_end',
        case_id: c.case_id,
        expected_version: c.version,
      }).expect(409);
      expect(
        await count(
          'guardian_link_cases',
          `state='held' AND proposed_by IS NULL`,
        ),
      ).toBe(1);
      await sql(`WITH grants AS (
        INSERT INTO access_grants (principal_id,tenant_id,organization_id,scope_kind,role,operations,effective_from,effective_to,mfa_condition,status,granted_by,intent_id,request_digest,grant_key)
        SELECT principal_id,tenant_id,'${SCHOOL_B}','SCHOOL',role,operations,effective_from,effective_to,mfa_condition,status,granted_by,gen_random_uuid(),request_digest,
          CASE WHEN role IS NULL THEN repeat('b',64) ELSE repeat('c',64) END
        FROM access_grants WHERE principal_id='${THIRD}' AND organization_id='${SCHOOL_A}' RETURNING *)
        INSERT INTO access_grant_events (tenant_id,organization_id,grant_id,kind,to_version,effective_at,actor_id,intent_id,request_digest,reason)
        SELECT tenant_id,organization_id,id,'ISSUED',1,effective_from,granted_by,intent_id,request_digest,'Review duty' FROM grants`);
      const nextSchool = url.replace(SCHOOL_A, SCHOOL_B);
      const next = await request(app.getHttpServer())
        .get(nextSchool + '?view=cases')
        .expect(200);
      expect(next.body.items).toMatchObject([
        { case_id: c.case_id, waiting: false },
      ]);
      await request(app.getHttpServer())
        .post(nextSchool)
        .send({
          intent_id: randomUUID(),
          action: 'lift',
          case_id: c.case_id,
          expected_version: c.version + 1,
        })
        .expect(200);
      expect(await links()).toBe(1);
    } finally {
      await sql(
        `UPDATE students SET organization_id='${SCHOOL_A}' WHERE id='${STUDENT}'`,
      );
    }
  });

  it('AC1 one reviewer holds a named pair and only that link stops', async () => {
    const picks = await list('links').expect(200);
    expect(picks.body.items).toHaveLength(2);
    await hold().expect(200, { outcome: 'held' });
    expect(await links()).toBe(0);
    expect(await count('student_guardians', `id='${OTHER_LINK}'`)).toBe(1);
    expect(
      await db.refusal(
        `INSERT INTO student_guardians (tenant_id,student_id,guardian_id,relationship) VALUES ('${T1}','${STUDENT}','${GUARDIAN}','mother')`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('AC2 refuses no grant, another school, a support session and a replay change', async () => {
    as(NOBODY);
    await hold().expect(403);
    as(HOLDER);
    await request(app.getHttpServer())
      .get(url.replace(SCHOOL_A, SCHOOL_B))
      .expect(403);
    session = { ...session, actorSub: SECOND };
    await hold().expect(403);
    as(HOLDER);
    const body = {
      intent_id: randomUUID(),
      action: 'hold',
      ...pair,
      ...reason,
    };
    await post(body).expect(200);
    await post(body).expect(200, { outcome: 'held' });
    await post({ ...body, evidence: 'other' }).expect(409);
    expect(await count('guardian_link_case_events', 'true')).toBe(1);
  });

  it('AC2 a party of the link neither sees the case nor acts on it', async () => {
    as(PARENT);
    expect((await list('links').expect(200)).body.items).toEqual([]);
    await hold().expect(409);
    as(HOLDER);
    await hold().expect(200);
    const c = await current();
    as(PARENT);
    expect((await list().expect(200)).body.items).toEqual([]);
    await post({
      action: 'lift',
      case_id: c.case_id,
      expected_version: c.version,
    }).expect(409);
  });

  it('AC3 AC4 the holder cannot lift; a second reviewer restores exactly', async () => {
    await hold().expect(200);
    await (await act(HOLDER, 'lift')).req.expect(403);
    await (await act(SECOND, 'lift')).req.expect(200, { outcome: 'lifted' });
    expect(
      await count(
        'student_guardians',
        `id='${LINK}' AND relationship='mother' AND can_pickup=false AND is_primary_contact`,
      ),
    ).toBe(1);
  });

  it('AC3 an open proposal never blocks a hold; withdraw and reject free it', async () => {
    await post({ action: 'propose_end', ...pair, ...reason }).expect(200, {
      outcome: 'proposed',
    });
    expect(await links()).toBe(1);
    await (
      await act(SECOND, 'hold', reason)
    ).req.expect(200, { outcome: 'held' });
    await (await act(SECOND, 'withdraw')).req.expect(403);
    await (await act(HOLDER, 'withdraw')).req.expect(200, { outcome: 'held' });
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    await (await act(SECOND, 'confirm_end')).req.expect(403);
    await (await act(THIRD, 'reject')).req.expect(200, { outcome: 'held' });
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
  });

  it('AC4 a confirmed ending is for good', async () => {
    await pickup('CARD-1');
    await hold().expect(200);
    const prior = (await current()) as Held;
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    await (await act(HOLDER, 'confirm_end')).req.expect(403);
    await (
      await act(THIRD, 'confirm_end')
    ).req.expect(200, { outcome: 'ended' });
    await post({
      action: 'release_pickup',
      case_id: prior.case_id,
      expected_version: prior.version + 2,
      pickup_id: prior.suspended_pickups![0].pickup_id,
    }).expect(409);
    expect(await liveFor('CARD-1')).toBe(0);
    expect(await links()).toBe(0);
    expect(
      await db.refusal(
        `INSERT INTO student_guardians (tenant_id,student_id,guardian_id,relationship) VALUES ('${T1}','${STUDENT}','${GUARDIAN}','mother')`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('AC5 a legacy relationship is held and lifted like any other', async () => {
    await sql(
      `INSERT INTO learner_relationships (id,tenant_id,organization_id,learner_id,party_type,party_id,purpose,state,legacy,version,effective_from,proof_ref,created_by)
       VALUES ('${RELATION}','${T1}','${SCHOOL_A}','${STUDENT}','guardian','${GUARDIAN}','guardian','active',true,1,now() - interval '1 day','legacy:student_guardians','${HOLDER}')
       ON CONFLICT DO NOTHING`,
    );
    await hold().expect(200);
    const state = (s: string) =>
      count('learner_relationships', `id='${RELATION}' AND state='${s}'`);
    expect(await state('disputed')).toBe(1);
    await (await act(SECOND, 'lift')).req.expect(200);
    expect(await state('active')).toBe(1);
  });

  it('AC7 the held guardian sees paused and nothing else', async () => {
    await hold().expect(200);
    as(PARENT);
    await request(app.getHttpServer())
      .get('/identity/me/guardian-access')
      .expect(200, {
        items: [{ learner: 'Lea Rner0' }],
        complete: true,
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
      });
  });

  it('marks a hold overdue after seven days without restoring it', async () => {
    await hold().expect(200);
    await sql(
      `UPDATE guardian_link_cases SET held_at = now() - interval '8 days'`,
    );
    as(SECOND);
    const res = await list().expect(200);
    expect(res.body.items[0]).toMatchObject({ overdue: true, state: 'held' });
    expect(await links()).toBe(0);
  });

  const SECOND_RECORD = uid(22);
  const record = (id: string, user: string | null, email: string | null) =>
    sql(
      `INSERT INTO guardians (id,tenant_id,user_id,first_name,last_name,phone_primary,email)
       VALUES ('${id}','${T1}',${user ? `'${user}'` : 'NULL'},'Other','Record','0799',${email ? `'${email}'` : 'NULL'})`,
    );
  const linkSql = (guardian: string) =>
    `INSERT INTO student_guardians (tenant_id,student_id,guardian_id,relationship) VALUES ('${T1}','${STUDENT}','${guardian}','mother')`;

  it('review 1: a guardian named by a case cannot be deleted', async () => {
    await sql(`DELETE FROM student_guardians WHERE id='${OTHER_LINK}'`);
    await hold().expect(200);
    await expect(refuseLinkedGuardian(db.prisma, GUARDIAN, T1)).rejects.toThrow(
      /no longer ended or narrowed/,
    );
    expect(
      await db.refusal(`DELETE FROM guardians WHERE id='${GUARDIAN}'`),
    ).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('review 2: every decision locks the learner before the case', async () => {
    await pickup(GUARDIAN);
    const locks: string[] = [];
    let afterLock: (() => void) | undefined;
    const locked = new Promise<void>((resolve) => {
      afterLock = resolve;
    });
    const real = db.prisma.$transaction.bind(db.prisma) as (
      run: (tx: Record<string, unknown>) => unknown,
    ) => Promise<unknown>;
    const spy = jest.spyOn(db.prisma, '$transaction').mockImplementation(((
      run: (tx: unknown) => unknown,
    ) =>
      real((tx) => {
        const query = tx.$queryRaw as (...a: unknown[]) => unknown;
        return run(
          new Proxy(tx, {
            get: (target, key) =>
              key === '$queryRaw'
                ? (...args: unknown[]) => {
                    const text = (args[0] as { sql?: string }).sql ?? '';
                    if (text.includes('FOR UPDATE'))
                      locks.push(
                        text.includes('public.students') ? 'learner' : 'case',
                      );
                    const result = query.apply(target, args);
                    if (
                      text.includes('public.students') &&
                      text.includes('FOR UPDATE')
                    ) {
                      return Promise.resolve(result).then((rows) => {
                        afterLock?.();
                        return rows;
                      });
                    }
                    return result;
                  }
                : (Reflect.get(target, key) as unknown),
          }),
        );
      })) as never);
    // The PGlite pool has one connection. Queue collection during the hold,
    // and verify both paths actually issue the conflicting learner lock.
    const pending = hold()
      .expect(200)
      .then((response) => response.status);
    await Promise.race([locked, pending]);
    const collection = db.prisma.$transaction((tx) =>
      loadAuthoritiesLocked(
        tx,
        { tenant_id: T1, organization_id: SCHOOL_A },
        STUDENT,
        GUARDIAN,
      ),
    );
    expect(await pending).toBe(200);
    expect((await collection).authorities).toEqual([]);
    expect(locks.filter((lock) => lock === 'learner')).toHaveLength(2);
    const c = await current();
    locks.length = 0;
    as(SECOND);
    const decide = (action: string) =>
      post({
        action,
        case_id: c.case_id,
        expected_version: c.version,
        ...reason,
      });
    // Two writers at once: one is applied, the other is told it is stale.
    const both = await Promise.all([decide('lift'), decide('propose_end')]);
    spy.mockRestore();
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(locks.filter((l) => l !== 'learner' && l !== 'case')).toEqual([]);
    expect(locks[0]).toBe('learner');
    expect(locks).toContain('case');
  });

  it('review 3: an account linked after the hold is held too', async () => {
    await sql(`UPDATE guardians SET user_id=NULL WHERE id='${GUARDIAN}'`);
    await sql(`DELETE FROM student_guardians WHERE id='${OTHER_LINK}'`);
    await hold().expect(200);
    await sql(
      `UPDATE guardians SET user_id='${PARENT}' WHERE id='${GUARDIAN}'`,
    );
    as(PARENT);
    const res = await request(app.getHttpServer())
      .get('/identity/me/guardian-access')
      .expect(200);
    expect(res.body.items).toEqual([{ learner: 'Lea Rner0' }]);
    expect((await list().expect(200)).body.items).toEqual([]);
    await record(SECOND_RECORD, PARENT, null);
    expect(await db.refusal(linkSql(SECOND_RECORD))).toMatch(
      /GUARDIAN_LINK_HELD/,
    );
  });

  it('review 4: a lift is refused while another case holds the same person', async () => {
    await record(SECOND_RECORD, PARENT, null);
    await sql(linkSql(SECOND_RECORD));
    await sql(`UPDATE guardians SET user_id=NULL WHERE id='${SECOND_RECORD}'`);
    await hold().expect(200);
    await post({
      action: 'hold',
      ...pair,
      party_id: SECOND_RECORD,
      ...reason,
    }).expect(200);
    await sql(
      `UPDATE guardians SET user_id='${PARENT}' WHERE id='${SECOND_RECORD}'`,
    );
    as(SECOND);
    const items = (await list().expect(200)).body.items as {
      case_id: string;
      version: number;
    }[];
    for (const c of items)
      await post({
        action: 'lift',
        case_id: c.case_id,
        expected_version: c.version,
      }).expect(403);
  });

  it('review 4: no update reopens a held relationship', async () => {
    await sql(
      `INSERT INTO learner_relationships (id,tenant_id,organization_id,learner_id,party_type,party_id,purpose,state,version,effective_from,proof_ref,created_by)
       VALUES ('${RELATION}','${T1}','${SCHOOL_A}','${STUDENT}','guardian','${GUARDIAN}','guardian','active',1,now() - interval '1 day','proof','${HOLDER}')
       ON CONFLICT (id) DO UPDATE SET state='active'`,
    );
    await hold().expect(200);
    expect(
      await db.refusal(
        `UPDATE learner_relationships SET state='active' WHERE id='${RELATION}'`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('review 5: the same verified contact or a pickup authority is refused, a stranger is flagged', async () => {
    await sql(`UPDATE users SET email_verified_at=now() WHERE id='${PARENT}'`);
    await hold().expect(200);
    await record(SECOND_RECORD, null, 'P3@EXAMPLE.TEST');
    expect(await db.refusal(linkSql(SECOND_RECORD))).toMatch(
      /GUARDIAN_LINK_HELD/,
    );
    expect(
      await db.refusal(
        `INSERT INTO transport_handover_authorities (tenant_id,organization_id,student_id,recipient_ref,valid_from,created_by)
         VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','${GUARDIAN}',now(),'${HOLDER}')`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
    expect((await current()) as object).toMatchObject({
      new_person_added: false,
    });
    const stranger = uid(23);
    await record(stranger, null, 'someone@example.test');
    await sql(linkSql(stranger));
    expect((await current()) as object).toMatchObject({
      new_person_added: true,
    });
  });

  it('a pickup authority given before the hold stops with it and returns on lift', async () => {
    const live = () =>
      db.prisma.$queryRawUnsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM transport_handover_authorities
         WHERE student_id='${STUDENT}' AND recipient_ref='${GUARDIAN}' AND revoked_at IS NULL`,
      );
    await sql(
      `INSERT INTO transport_handover_authorities (tenant_id,organization_id,student_id,recipient_ref,valid_from,created_by)
       VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','${GUARDIAN}',now() - interval '1 day','${HOLDER}')`,
    );
    await hold().expect(200);
    expect((await live())[0].n).toBe(0);
    const c = await current();
    as(SECOND);
    await post({
      action: 'lift',
      case_id: c.case_id,
      expected_version: c.version,
    }).expect(200);
    expect((await live())[0].n).toBe(1);
  });

  const raw = () => db.prisma.$queryRaw.bind(db.prisma);
  const found = (value: unknown) => ({
    findFirst: () => Promise.resolve(value),
    findMany: () => Promise.resolve(value ? [value] : []),
    findUnique: () => Promise.resolve(value),
  });
  const contactsOf = () =>
    sql(
      `UPDATE guardians SET email='held@example.test', phone_primary='+254700000001' WHERE id='${GUARDIAN}'`,
    );

  it('sending: a queued message to a held guardian is suppressed with a reason', async () => {
    await hold().expect(200);
    const client = {
      $queryRaw: raw(),
      comm_recipient_relationships: found({
        learner_ref: STUDENT,
        person_ref: GUARDIAN,
      }),
      students: found({ id: STUDENT }),
      guardians: found({
        user_id: PARENT,
        phone_primary: '0700',
        sms_opt_in: true,
      }),
    };
    const answer = await recheckOutboxRow(
      client as never,
      {
        id: uid(70),
        tenant_id: T1,
        organization_id: SCHOOL_A,
        purpose: 'guardian_messaging',
        recipient_relationship_id: uid(71),
        body: 'Absent today',
        generation: 1,
        enqueued_by: HOLDER,
        effect_id: uid(72),
      },
      new Date(),
    );
    expect(answer).toEqual({ ok: false, reason: 'GUARDIAN_ACCESS_PAUSED' });
  });

  it('sending: a fee reminder leaves out the held contacts typed on the learner', async () => {
    await contactsOf();
    await hold().expect(200);
    const audit: unknown[] = [];
    const client = {
      $queryRaw: raw(),
      students: found({
        first_name: 'Lea',
        last_name: 'Rner',
        profile_id: null,
        guardian_phone: '0700000001',
        guardian_email: 'HELD@example.test',
      }),
      student_guardians: found(null),
      tenants: found({ country_code: 'KE' }),
      profiles: found(null),
      audit_logs: {
        create: ({ data }: { data: unknown }) => {
          audit.push(data);
          return Promise.resolve(data);
        },
      },
    };
    const { contacts } = await resolveInvoiceReminderContacts(
      client as never,
      T1,
      STUDENT,
    );
    expect(contacts).toEqual({ phones: [], emails: [] });
    expect(audit).toEqual([
      expect.objectContaining({
        action: 'finance.reminder_contact_withheld',
      }),
    ]);
  });

  it('sending: a report card does not go to the held address typed on the learner', async () => {
    await contactsOf();
    await hold().expect(200);
    await expect(
      assertReportCardRecipient(
        { $queryRaw: raw(), student_guardians: found(null) } as never,
        T1,
        { id: STUDENT, guardian_email: 'held@example.test' },
        'held@example.test',
      ),
    ).rejects.toThrow(/on file/);
  });

  it('sending: a queued announcement drops a recipient left with no learner', async () => {
    await sql(`DELETE FROM student_guardians WHERE id='${OTHER_LINK}'`);
    await hold().expect(200);
    const sent: string[] = [];
    const states: string[] = [];
    const audit: unknown[] = [];
    const recipient = {
      id: uid(80),
      recipient_id: PARENT,
      delivery_status: 'pending',
    };
    const client = {
      $queryRaw: raw(),
      communication_recipients: {
        findMany: () => Promise.resolve([recipient]),
        updateMany: ({ data }: { data: { delivery_status: string } }) => {
          states.push(data.delivery_status);
          return Promise.resolve({ count: 1 });
        },
      },
      profiles: found({ email: 'held@example.test', phone: null }),
      audit_logs: {
        create: ({ data }: { data: unknown }) => {
          audit.push(data);
          return Promise.resolve(data);
        },
      },
    };
    const email = {
      sendEmail: () => {
        sent.push('x');
        return Promise.resolve({ success: true });
      },
    };
    const send = () =>
      dispatchCommunicationRecipients(
        client as never,
        email as never,
        {} as never,
        T1,
        { id: uid(81), type: 'email', subject: 's', body: 'b' } as never,
      );
    await send();
    expect(sent).toEqual([]);
    expect(states).toContain('failed');
    expect(audit).toEqual([
      expect.objectContaining({
        action: 'communication.recipient_dropped',
        changes: { reason: 'GUARDIAN_ACCESS_PAUSED' },
      }),
    ]);
    // An ambiguous school message cannot be cleared by a different learner.
    await sql(
      `INSERT INTO student_guardians (tenant_id,student_id,guardian_id,relationship) VALUES ('${T1}','${OTHER_STUDENT}','${GUARDIAN}','mother')`,
    );
    await send();
    expect(sent).toEqual([]);
    await lift();
    await send();
    expect(sent).toEqual(['x']);
  });

  it('refusal: a fenced write is a 409 that points to Guardian reviews', async () => {
    await hold().expect(200);
    const message = await db.refusal(linkSql(GUARDIAN));
    const answer: { status?: number; body?: Record<string, unknown> } = {};
    const response = {
      status(code: number) {
        answer.status = code;
        return this;
      },
      json(body: Record<string, unknown>) {
        answer.body = body;
      },
      setHeader() {},
      getHeader() {},
    };
    new HttpExceptionFilter().catch(new Error(message), {
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => ({ url: '/x', method: 'POST', headers: {} }),
      }),
    } as never);
    expect(answer.status).toBe(409);
    expect(JSON.stringify(answer.body)).toContain('Open Guardian reviews');
    expect(JSON.stringify(answer.body)).not.toContain('GUARDIAN_LINK_HELD"}');
  });

  const authorisation = (user: string | null, name = 'Recipient') =>
    `INSERT INTO boarding_recipient_authorizations (tenant_id,organization_id,student_id,recipient_name,recipient_relationship,recipient_user_id,intent_id,intent_digest,authorized_by)
     VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','${name}','aunt',${user ? `'${user}'` : 'NULL'},'${randomUUID()}',repeat('a',64),'${HOLDER}')`;
  const authorisations = (status: string) =>
    count(
      'boarding_recipient_authorizations',
      `student_id='${STUDENT}' AND status='${status}'`,
    );
  const clearAuthorisations = () =>
    sql(`DELETE FROM boarding_recipient_authorizations`);
  const pickup = (ref: string) =>
    sql(
      `INSERT INTO transport_handover_authorities (tenant_id,organization_id,student_id,recipient_ref,valid_from,created_by)
       VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','${ref}',now() - interval '1 day','${HOLDER}')`,
    );
  const liveFor = (ref: string) =>
    count(
      'transport_handover_authorities',
      `student_id='${STUDENT}' AND recipient_ref='${ref}' AND revoked_at IS NULL`,
    );
  type Held = {
    case_id: string;
    version: number;
    companions?: { case_id: string; version: number; guardian: string }[];
    suspended_pickups?: { pickup_id: string; name: string }[];
  };
  const liftOf = (c: Held) => ({
    action: 'lift',
    case_id: c.case_id,
    expected_version: c.version,
    companions: c.companions?.map((o) => ({
      case_id: o.case_id,
      expected_version: o.version,
    })),
  });
  const lift = async (caseId?: string) => {
    as(THIRD);
    const items = (await list().expect(200)).body.items as {
      case_id: string;
      version: number;
    }[];
    const c = items.find((i) => !caseId || i.case_id === caseId)!;
    as(SECOND);
    return post(liftOf(c)).expect(200);
  };

  const handover = async () => {
    const [auth] = await db.prisma.$queryRawUnsafe<{ id: string }[]>(
      `SELECT id FROM boarding_recipient_authorizations`,
    );
    const fingerprint = await db.prisma.$transaction((tx) =>
      computeLeaveCustodyFingerprint(tx, T1, STUDENT, { tenantWide: true }),
    );
    const exeat = uid(61);
    await sql(`DELETE FROM exeat_requests`);
    await sql(
      `INSERT INTO exeat_requests (id,tenant_id,student_id,requested_by,leave_start,leave_end,reason,custody_fingerprint)
       VALUES ('${exeat}','${T1}','${STUDENT}','${HOLDER}',now(),now() + interval '1 day','home','${fingerprint}')`,
    );
    return recordHandover(db.prisma, exeat, T1, HOLDER, {
      intent_id: randomUUID(),
      recipient_authorization_id: auth.id,
      handed_over_at: new Date().toISOString(),
      evidence_ref: 'desk',
    });
  };

  it('H1 a boarding authorisation stops with the hold and returns on lift', async () => {
    await clearAuthorisations();
    await sql(authorisation(PARENT));
    await sql(authorisation(null, 'Card holder'));
    await sql(authorisation(THIRD, 'Other adult'));
    await hold().expect(200);
    // The account itself, as a reference or a principal, is refused too.
    expect(
      await db.refusal(
        `INSERT INTO transport_handover_authorities (tenant_id,organization_id,student_id,recipient_ref,valid_from,created_by)
         VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','${PARENT}',now(),'${HOLDER}')`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
    expect(
      await db.refusal(
        `INSERT INTO learner_relationships (tenant_id,organization_id,learner_id,party_type,party_id,purpose,state,version,effective_from,proof_ref,created_by)
         VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','principal','${PARENT}','guardian','active',1,now(),'proof','${HOLDER}')`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
    expect(await authorisations('held')).toBe(2);
    expect(await authorisations('active')).toBe(1);
    expect(await db.refusal(authorisation(PARENT))).toMatch(
      /GUARDIAN_LINK_HELD/,
    );
    await lift();
    expect(await authorisations('active')).toBe(3);
  });

  it('H1 the handover itself refuses a held person', async () => {
    await clearAuthorisations();
    await hold().expect(200);
    // A row that slipped past the fence: the handover still has to say no.
    await sql(
      `ALTER TABLE boarding_recipient_authorizations DISABLE TRIGGER USER`,
    );
    await sql(authorisation(PARENT));
    await sql(
      `ALTER TABLE boarding_recipient_authorizations ENABLE TRIGGER USER`,
    );
    await expect(handover()).rejects.toMatchObject({
      response: { code: 'GUARDIAN_LINK_HELD' },
    });
  });

  it('H3 a legacy account link alone can be picked, held and lifted', async () => {
    await sql(
      `INSERT INTO auth.users (id,email) VALUES ('${NOBODY}','only@example.test') ON CONFLICT (id) DO NOTHING`,
    );
    await sql(
      `INSERT INTO users (id,tenant_id,email,first_name,last_name) VALUES ('${NOBODY}','${T1}','only@example.test','Only','Link') ON CONFLICT (id) DO NOTHING`,
    );
    await sql(
      `INSERT INTO profiles (id,tenant_id,email,full_name) VALUES ('${NOBODY}','${T1}','only@example.test','Only Link')
       ON CONFLICT (id) DO UPDATE SET tenant_id=excluded.tenant_id, full_name=excluded.full_name`,
    );
    await sql(`DELETE FROM parent_student_links`);
    for (const parent of [NOBODY, PARENT])
      await sql(
        `INSERT INTO parent_student_links (tenant_id,parent_id,student_id,relationship) VALUES ('${T1}','${parent}','${STUDENT}','aunt')`,
      );
    const picks = (await list('links').expect(200)).body.items as {
      learner_id: string;
      party_type: string;
      party_id: string;
    }[];
    // A bound guardian record stands for its account: one entry, not two.
    expect(
      picks
        .filter((p) => p.learner_id === STUDENT)
        .map((p) => `${p.party_type}:${p.party_id}`)
        .sort(),
    ).toEqual([`guardian:${GUARDIAN}`, `principal:${NOBODY}`]);
    await post({
      action: 'hold',
      ...pair,
      party_type: 'principal',
      party_id: NOBODY,
      ...reason,
    }).expect(200);
    const mine = () => count('parent_student_links', `parent_id='${NOBODY}'`);
    expect(await mine()).toBe(0);
    await sql(
      `UPDATE parent_student_links SET is_primary=true WHERE parent_id='${PARENT}'`,
    );
    await lift();
    expect(await mine()).toBe(1);
    expect(await count('parent_student_links', 'is_primary')).toBe(1);
    await sql(`DELETE FROM parent_student_links`);
  });

  it('H4 a held account cannot come back through a new record', async () => {
    await hold().expect(200);
    await record(SECOND_RECORD, null, null);
    await sql(
      `INSERT INTO learner_relationships (tenant_id,organization_id,learner_id,party_type,party_id,purpose,state,version,effective_from,proof_ref,created_by)
       VALUES ('${T1}','${SCHOOL_A}','${STUDENT}','guardian','${SECOND_RECORD}','guardian','active',1,now() - interval '1 day','proof','${HOLDER}')`,
    );
    const bind = () =>
      db.refusal(
        `UPDATE guardians SET user_id='${PARENT}' WHERE id='${SECOND_RECORD}'`,
      );
    expect(await bind()).toMatch(/GUARDIAN_LINK_HELD/);
    await sql(`ALTER TABLE learner_relationships DISABLE TRIGGER USER`);
    await sql(
      `UPDATE learner_relationships SET state='revoked' WHERE party_id='${SECOND_RECORD}'`,
    );
    await sql(`ALTER TABLE learner_relationships ENABLE TRIGGER USER`);
    await pickup(SECOND_RECORD);
    expect(await bind()).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('H5 contact edits cannot reopen access or erase held addresses', async () => {
    await sql(
      `UPDATE guardians SET phone_secondary='+254 700 000 002' WHERE id='${GUARDIAN}'`,
    );
    await hold().expect(200);
    await sql(
      `UPDATE guardians SET phone_secondary='+254 700 000 003' WHERE id='${GUARDIAN}'`,
    );
    const held = await heldContacts(db.prisma, T1, STUDENT);
    expect(held.phone('0700000002')).toBe(true);
    expect(held.phone('0700000003')).toBe(true);
    await record(SECOND_RECORD, SECOND, null);
    await sql(linkSql(SECOND_RECORD));
    expect(
      await db.refusal(
        `UPDATE guardians SET phone_primary='0700000002' WHERE id='${SECOND_RECORD}'`,
      ),
    ).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('H5 refuses a second account with a local phone spelling', async () => {
    await sql(
      `UPDATE guardians SET phone_primary='+254 700 000 002' WHERE id='${GUARDIAN}'`,
    );
    await hold().expect(200);
    await record(SECOND_RECORD, SECOND, null);
    await sql(
      `UPDATE guardians SET phone_secondary='0700000002' WHERE id='${SECOND_RECORD}'`,
    );
    expect(await db.refusal(linkSql(SECOND_RECORD))).toMatch(
      /GUARDIAN_LINK_HELD/,
    );
  });

  it('H3 locked transport rejects an unbound UUID and a held person', async () => {
    const unknown = uid(99);
    const check = (ref: string) =>
      db.prisma.$transaction((tx) =>
        loadAuthoritiesLocked(
          tx,
          { tenant_id: T1, organization_id: SCHOOL_A },
          STUDENT,
          ref,
        ),
      );
    await pickup(unknown);
    await pickup(GUARDIAN);
    await pickup(SECOND);
    await sql(`UPDATE users SET email_verified_at=now() WHERE id='${SECOND}'`);
    expect((await check(SECOND)).authorities).toHaveLength(1);
    expect((await check(unknown)).authorities).toEqual([]);
    expect((await check(GUARDIAN)).authorities).toHaveLength(1);
    await hold().expect(200);
    expect((await check(unknown)).authorities).toEqual([]);
    expect((await check(GUARDIAN)).authorities).toEqual([]);
  });

  it('H7 blocks the compatibility conversation route after hold', async () => {
    const threads = () =>
      request(app.getHttpServer()).get('/conversations/parent-teacher');
    as(PARENT);
    await threads().expect(200);
    as(HOLDER);
    await hold().expect(200);
    as(PARENT);
    await threads().expect(403);
    await request(app.getHttpServer())
      .get('/conversations/parent-teacher/unread-count')
      .expect(403);
  });

  it('M2 only a stored administrator can create the link', async () => {
    await record(SECOND_RECORD, null, null);
    const create = () =>
      request(app.getHttpServer())
        .post('/guardians/link')
        .set('Idempotency-Key', 'idem-link')
        .send({
          student_id: STUDENT,
          guardian_id: SECOND_RECORD,
          relationship: 'mother',
        });
    await create().expect(403);
    await create().expect(403);
    await sql(`INSERT INTO access_grants (principal_id,tenant_id,organization_id,scope_kind,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
         VALUES ('${HOLDER}','${T1}','${SCHOOL_A}','SCHOOL','school_administrator',ARRAY['students.read'],now() - interval '1 day','ACTIVE','${NOBODY}','${randomUUID()}',repeat('a',64),repeat('8',64))`);
    session.actorSub = SECOND;
    await create().expect(403);
    await create().expect(403);
    as(HOLDER);
    proof = 'missing';
    await create().expect(403);
    await create().expect(403);
    proof = 'expired';
    await create().expect(403);
    await create().expect(403);
    proof = 'live';
    await sql(`INSERT INTO student_guardians (tenant_id,student_id,guardian_id,relationship)
      VALUES ('${T1}','${OTHER_STUDENT}','${SECOND_RECORD}','mother')`);
    try {
      await sql(
        `UPDATE students SET organization_id='${SCHOOL_B}' WHERE id='${OTHER_STUDENT}'`,
      );
      for (let i = 0; i < 2; i++) {
        await create().expect(404);
        expect((await list('links').expect(200)).body.items).not.toContainEqual(
          expect.objectContaining({ party_id: SECOND_RECORD }),
        );
      }
    } finally {
      await sql(
        `UPDATE students SET organization_id='${SCHOOL_A}' WHERE id='${OTHER_STUDENT}'`,
      );
    }
    await sql(
      `DELETE FROM student_guardians WHERE guardian_id='${SECOND_RECORD}'`,
    );
    await create().expect(201);
    expect(await links()).toBe(2);
  });

  it('M1 restores distinct unexpired pickup periods', async () => {
    await sql(`INSERT INTO transport_handover_authorities (tenant_id,organization_id,student_id,recipient_ref,valid_from,valid_to,created_by)
      SELECT '${T1}','${SCHOOL_A}','${STUDENT}','${GUARDIAN}',now()+d*interval '1 day',now()+(d+1)*interval '1 day','${HOLDER}' FROM (VALUES(1),(3)) periods(d)`);
    await hold().expect(200);
    expect(await liveFor(GUARDIAN)).toBe(0);
    await lift();
    expect(await liveFor(GUARDIAN)).toBe(2);
  });

  it('H2 grouped cards require all cases', async () => {
    await record(SECOND_RECORD, null, null);
    await sql(
      `UPDATE guardians SET phone_primary='0700' WHERE id='${SECOND_RECORD}'`,
    );
    await sql(linkSql(SECOND_RECORD));
    await pickup('CARD-9');
    await hold().expect(200);
    as(THIRD);
    const c: Held = (await list().expect(200)).body.items[0];
    expect(c.companions).toHaveLength(1);
    await post({
      action: 'release_pickup',
      case_id: c.case_id,
      expected_version: c.version,
      pickup_id: c.suspended_pickups![0].pickup_id,
    }).expect(409);
    await post(liftOf(c)).expect(200);
    expect(await liveFor('CARD-9')).toBe(1);
  });

  it('M1 a second record with the same contact is offered, held together and lifted together', async () => {
    await record(SECOND_RECORD, null, null);
    await sql(
      `UPDATE guardians SET phone_primary='+254 700' WHERE id='${SECOND_RECORD}'`,
    );
    await sql(
      `UPDATE guardians SET phone_primary='254700' WHERE id='${GUARDIAN}'`,
    );
    await sql(linkSql(SECOND_RECORD));
    const picks = (await list('links').expect(200)).body.items as {
      learner_id: string;
      party_id: string;
      same_contact?: { party_id: string; guardian: string }[];
    }[];
    expect(
      picks.find((p) => p.learner_id === STUDENT && p.party_id === GUARDIAN)
        ?.same_contact,
    ).toEqual([{ party_id: SECOND_RECORD, guardian: 'Other Record' }]);
    await hold().expect(200);
    expect(await links()).toBe(0);
    expect(await db.refusal(linkSql(SECOND_RECORD))).toMatch(
      /GUARDIAN_LINK_HELD/,
    );
    await lift();
    expect(await links()).toBe(2);
    await sql(
      `UPDATE guardians SET phone_primary='0700' WHERE id='${GUARDIAN}'`,
    );
  });

  it('M1 an unticked record keeps its link and stays visible in the case', async () => {
    await record(SECOND_RECORD, null, null);
    await sql(
      `UPDATE guardians SET phone_primary='0700' WHERE id='${SECOND_RECORD}'`,
    );
    await sql(linkSql(SECOND_RECORD));
    await post({
      action: 'hold',
      ...pair,
      ...reason,
      leave_ids: [SECOND_RECORD],
    }).expect(200);
    expect(await links()).toBe(1);
    expect((await current()) as object).toMatchObject({
      same_contact: [{ party_id: SECOND_RECORD, guardian: 'Other Record' }],
    });
  });

  it('M2 a pickup reference without an account is suspended and given back', async () => {
    await clearAuthorisations();
    await pickup('CARD-77');
    await pickup(THIRD);
    await hold().expect(200);
    expect(await liveFor('CARD-77')).toBe(0);
    expect(await liveFor(THIRD)).toBe(1);
    expect((await current()) as object).toMatchObject({
      suspended_pickups: [{ name: 'CARD-77' }],
    });
    await lift();
    expect(await liveFor('CARD-77')).toBe(1);
  });

  it('M2 the references stay suspended while another hold on the learner is in force', async () => {
    await clearAuthorisations();
    await record(SECOND_RECORD, null, null);
    await sql(linkSql(SECOND_RECORD));
    await pickup('CARD-77');
    await sql(authorisation(null, 'Card holder'));
    await hold().expect(200);
    const first = (await current()).case_id;
    as(THIRD);
    await post({
      action: 'hold',
      ...pair,
      party_id: SECOND_RECORD,
      ...reason,
    }).expect(200);
    as(HOLDER);
    const other = ((await list()).body.items as Held[]).find(
      (c) => c.case_id !== first,
    )!;
    await post({
      action: 'release_pickup',
      case_id: other.case_id,
      expected_version: other.version,
      pickup_id: other.suspended_pickups![0].pickup_id,
    }).expect(409);
    await lift(first);
    expect(await liveFor('CARD-77')).toBe(0);
    expect(await authorisations('held')).toBe(1);
    await lift();
    expect(await liveFor('CARD-77')).toBe(1);
    expect(await authorisations('active')).toBe(1);
  });

  const transport = () => new TransportHandoverAuthoritiesService(db.prisma);
  const desk = { tenantId: T1, userId: HOLDER };
  const idOf = async (table: string, where: string) =>
    (
      await db.prisma.$queryRawUnsafe<{ id: string }[]>(
        `SELECT id FROM public.${table} WHERE ${where}`,
      )
    )[0].id;

  it('FR-015 an issued, school-verified recipient reference is not an arbitrary card', async () => {
    const check = (ref: string) =>
      db.prisma.$transaction((tx) =>
        loadAuthoritiesLocked(
          tx,
          { tenant_id: T1, organization_id: SCHOOL_A },
          STUDENT,
          ref,
        ),
      );
    await pickup('UNVERIFIED');
    expect((await check('UNVERIFIED')).authorities).toEqual([]);
    await transport().issue(desk as never, [SCHOOL_A], {
      intent_id: randomUUID(),
      student_id: STUDENT,
      recipient_ref: 'SCHOOL-CARD',
      valid_from: new Date(Date.now() - 60000).toISOString(),
      valid_to: new Date(Date.now() + 3600000).toISOString(),
      verification_ref: 'desk register',
      reason: 'school verified recipient',
    });
    expect((await check('SCHOOL-CARD')).authorities).toHaveLength(1);
    await hold().expect(200);
    expect((await check('SCHOOL-CARD')).authorities).toEqual([]);
  });

  it('a revocation or dispute made during the hold outlives the lift', async () => {
    await clearAuthorisations();
    await pickup('CARD-77');
    await pickup(GUARDIAN);
    await sql(authorisation(null, 'Card holder'));
    await sql(authorisation(PARENT));
    await hold().expect(200);
    await transport().revoke(
      desk as never,
      [SCHOOL_A],
      await idOf('transport_handover_authorities', `recipient_ref='CARD-77'`),
      { reason: 'card lost' } as never,
    );
    await disputeRecipientAuthorization(
      db.prisma,
      await idOf(
        'boarding_recipient_authorizations',
        `recipient_name='Card holder'`,
      ),
      T1,
      HOLDER,
      { intent_id: randomUUID(), reason: 'not family' },
    );
    expect(
      await count('audit_logs', `action='transport.handover_authority.revoke'`),
    ).toBeGreaterThan(0);
    await lift();
    expect(await liveFor('CARD-77')).toBe(0);
    expect(await liveFor(GUARDIAN)).toBe(1);
    expect(await authorisations('disputed')).toBe(1);
    expect(await authorisations('active')).toBe(1);
  });

  it('a companion record is lifted only at the version the reviewer saw', async () => {
    await clearAuthorisations();
    await record(SECOND_RECORD, null, null);
    await sql(
      `UPDATE guardians SET phone_primary='0700' WHERE id='${SECOND_RECORD}'`,
    );
    await sql(linkSql(SECOND_RECORD));
    await hold().expect(200);
    const cases = async () => {
      as(THIRD);
      return (await list().expect(200)).body.items as (Held & {
        guardian: string;
      })[];
    };
    const main = async () => {
      const c = (await cases()).find((i) => i.guardian !== 'Other Record')!;
      as(SECOND);
      return c;
    };
    const seen = await main();
    expect(seen.companions).toEqual([
      expect.objectContaining({ guardian: 'Other Record' }),
    ]);
    const refused = async (body: object) => {
      const res = await post(body).expect(409);
      expect(JSON.stringify(res.body)).toContain('Other Record');
      expect(await links()).toBe(0);
    };
    await refused({ ...liftOf(seen), companions: undefined });
    const other = (await cases()).find((i) => i.guardian === 'Other Record')!;
    as(THIRD);
    await post({
      action: 'propose_end',
      case_id: other.case_id,
      expected_version: other.version,
      ...reason,
    }).expect(200);
    as(SECOND);
    await refused(liftOf(seen));
    await refused(liftOf(await main()));
    await post({
      action: 'reject',
      case_id: other.case_id,
      expected_version: other.version + 1,
    }).expect(200);
    await post(liftOf(await main())).expect(200);
    expect(await links()).toBe(2);
  });

  it('M5 only a new anonymous boarding authorisation can be released after ending', async () => {
    await clearAuthorisations();
    await sql(authorisation(null, 'Old'));
    await hold().expect(200);
    const old = ((await current()) as Held).suspended_pickups![0].pickup_id;
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    await (await act(THIRD, 'confirm_end')).req.expect(200);
    await sql(authorisation(null, 'New'));
    const pickups = ((await current()) as Held).suspended_pickups!;
    expect(pickups.map((p) => p.name)).toEqual(['New']);
    const fresh = pickups.find((p) => p.name === 'New')!.pickup_id;
    await (
      await act(THIRD, 'release_pickup', { pickup_id: old })
    ).req.expect(409);
    await (
      await act(THIRD, 'release_pickup', { pickup_id: fresh })
    ).req.expect(200);
    expect(await authorisations('active')).toBe(1);
    expect(await authorisations('held')).toBe(1);
  });

  it('a pickup added without an account during a hold waits for a reviewer', async () => {
    await clearAuthorisations();
    await hold().expect(200);
    await pickup('CARD-88');
    await sql(authorisation(null, 'New card holder'));
    expect(await liveFor('CARD-88')).toBe(0);
    expect(await authorisations('held')).toBe(1);
    const seen = await current();
    const waiting = (seen as Held).suspended_pickups!;
    expect(waiting.map((w) => w.name).sort()).toEqual([
      'CARD-88',
      'New card holder',
    ]);
    const release = async (who: string, name: string) => {
      const c = (await current()) as Held;
      as(who);
      return post({
        action: 'release_pickup',
        case_id: c.case_id,
        expected_version: c.version,
        pickup_id: c.suspended_pickups!.find((w) => w.name === name)!.pickup_id,
      });
    };
    expect((await release(HOLDER, 'CARD-88')).status).toBe(403);
    expect((await release(SECOND, 'CARD-88')).status).toBe(200);
    expect((await release(SECOND, 'New card holder')).status).toBe(200);
    expect(await liveFor('CARD-88')).toBe(1);
    expect(await authorisations('active')).toBe(1);
    await lift();
    expect(await liveFor('CARD-88')).toBe(1);
  });

  it('the handover refuses an unreleased pickup without an account', async () => {
    await clearAuthorisations();
    await hold().expect(200);
    await sql(
      `ALTER TABLE boarding_recipient_authorizations DISABLE TRIGGER USER`,
    );
    await sql(authorisation(null, 'Slipped'));
    await sql(
      `ALTER TABLE boarding_recipient_authorizations ENABLE TRIGGER USER`,
    );
    await expect(handover()).rejects.toMatchObject({
      response: { code: 'PICKUP_UNDER_GUARDIAN_REVIEW' },
    });
  });
});
