import { randomUUID } from 'node:crypto';
import {
  type ExecutionContext,
  ForbiddenException,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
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
import { refuseLinkedGuardian } from '../guardians/guardian-review-required';

// P3-34 on the whole migration chain: real SQL, triggers and school guard. The
// session is stubbed; the named grant has its own specs and is faked by list.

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

const granted = new Set([HOLDER, SECOND, THIRD, PARENT]);

describe('P3-34 guardian hold', () => {
  let db: LifecycleDatabase;
  let app: INestApplication;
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
      controllers: [GuardianReviewController, GuardianAccessPausedController],
      providers: [
        GuardianReviewService,
        { provide: PrismaService, useValue: db.prisma },
        {
          provide: NamedApproverService,
          useValue: {
            requireNamedApproverInTransaction: (
              _tx: unknown,
              tenant: string,
              school: string,
              _family: string,
              actor: string,
            ) => {
              if (tenant !== T1 || school !== SCHOOL_A || !granted.has(actor))
                return Promise.reject(new ForbiddenException());
              return Promise.resolve();
            },
          },
        },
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
        `INSERT INTO user_roles (user_id,tenant_id,organization_id,role) VALUES ('${id}','${T1}','${SCHOOL_A}','teacher')`,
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
    as(HOLDER);
    // The history is append-only; the reset lifts that for the test only.
    for (const t of ['guardian_link_case_events', 'guardian_link_held_rows'])
      await sql(`ALTER TABLE ${t} DISABLE TRIGGER USER`);
    await sql(`TRUNCATE guardian_link_cases CASCADE`);
    await sql(`DELETE FROM student_guardians`);
    await sql(`ALTER TABLE transport_handover_authorities DISABLE TRIGGER USER`);
    await sql(`DELETE FROM transport_handover_authorities`);
    await sql(`ALTER TABLE transport_handover_authorities ENABLE TRIGGER USER`);
    await sql(`ALTER TABLE guardians DISABLE TRIGGER USER`);
    await sql(`DELETE FROM guardians WHERE id <> '${GUARDIAN}'`);
    await sql(`UPDATE guardians SET user_id='${PARENT}' WHERE id='${GUARDIAN}'`);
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
    const body = { intent_id: randomUUID(), action: 'hold', ...pair, ...reason };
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
    await (await act(SECOND, 'hold', reason)).req.expect(200, { outcome: 'held' });
    await (await act(SECOND, 'withdraw')).req.expect(403);
    await (await act(HOLDER, 'withdraw')).req.expect(200, { outcome: 'held' });
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    await (await act(SECOND, 'confirm_end')).req.expect(403);
    await (await act(THIRD, 'reject')).req.expect(200, { outcome: 'held' });
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
  });

  it('AC4 a confirmed ending is for good', async () => {
    await hold().expect(200);
    await (await act(SECOND, 'propose_end', reason)).req.expect(200);
    await (await act(HOLDER, 'confirm_end')).req.expect(403);
    await (await act(THIRD, 'confirm_end')).req.expect(200, { outcome: 'ended' });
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
    await expect(
      refuseLinkedGuardian(db.prisma, GUARDIAN, T1),
    ).rejects.toThrow(/no longer ended or narrowed/);
    expect(
      await db.refusal(`DELETE FROM guardians WHERE id='${GUARDIAN}'`),
    ).toMatch(/GUARDIAN_LINK_HELD/);
  });

  it('review 2: every decision locks the learner before the case', async () => {
    const locks: string[] = [];
    const real = db.prisma.$transaction.bind(db.prisma) as (
      run: (tx: Record<string, unknown>) => unknown,
    ) => Promise<unknown>;
    const spy = jest
      .spyOn(db.prisma, '$transaction')
      .mockImplementation(((run: (tx: unknown) => unknown) =>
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
                      return query.apply(target, args);
                    }
                  : (Reflect.get(target, key) as unknown),
            }),
          );
        })) as never);
    await hold().expect(200);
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
    await sql(`UPDATE guardians SET user_id='${PARENT}' WHERE id='${GUARDIAN}'`);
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
    await sql(
      `UPDATE guardians SET user_id=NULL WHERE id='${SECOND_RECORD}'`,
    );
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
    await sql(
      `UPDATE users SET email_verified_at=now() WHERE id='${PARENT}'`,
    );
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

});
