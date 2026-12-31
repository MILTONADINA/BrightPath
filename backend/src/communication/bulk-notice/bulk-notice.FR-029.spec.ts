/**
 * features/feature-09 FR-029 and FR-030 (J064). The real guard chain over the
 * bound module: only authentication supplies the session. Author and approver
 * hold stored grants and no role label.
 */
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import {
  PROVEN_SESSION,
  proveSecondFactor,
} from '../../auth/role-grants/second-factor-session.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { BulkNoticeModule } from './bulk-notice.module';

jest.setTimeout(120_000);

const SEND = 'communication.message.send';
const APPROVE = 'communication.dispatch';
const APPROVER = '30000000-0000-4000-8000-000000000009';
const CLASS = '50000000-0000-4000-8000-000000000001';
const SIBLING_CLASS = '50000000-0000-4000-8000-000000000002';
const PARENT = '60000000-0000-4000-8000-000000000001';

describe('governed bulk notice', () => {
  let app: INestApplication;
  let world: GrantWorld;
  let user: Row;

  function klass(id: string, organization_id: string, tenant_id = TENANT) {
    return { id, tenant_id, organization_id, name: 'Form 1', is_active: true };
  }

  const GUARDIAN = '80000000-0000-4000-8000-000000000001';
  const OPTED_OUT = '80000000-0000-4000-8000-000000000002';
  const OTHER_PARENT = '60000000-0000-4000-8000-000000000002';

  function guardian(id: string, user_id: string, sms_opt_in = true) {
    return { id, tenant_id: TENANT, user_id, sms_opt_in };
  }

  /** A parent's stored answer for one child. */
  function granted(parent_id: string, student_id = 'learner-1') {
    return {
      id: randomUUID(),
      tenant_id: TENANT,
      parent_id,
      student_id,
      consent_type: 'communication',
      granted: true,
    };
  }

  async function start(options: { reachable?: boolean } = {}) {
    const enrolled = (classId: string, studentId: string) => ({
      id: randomUUID(),
      tenant_id: TENANT,
      student_id: studentId,
      status: 'enrolled',
      deleted_at: null,
      class_sections: { class_id: classId, tenant_id: TENANT },
      students: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    });
    world = grantWorld({
      classes: [klass(CLASS, SCHOOL), klass(SIBLING_CLASS, SIBLING)],
      student_enrollments: [enrolled(CLASS, 'learner-1')],
      student_guardians:
        options.reachable === false
          ? []
          : [
              {
                id: randomUUID(),
                tenant_id: TENANT,
                student_id: 'learner-1',
                guardian_id: GUARDIAN,
                guardians: { user_id: PARENT },
              },
              {
                id: randomUUID(),
                tenant_id: TENANT,
                student_id: 'learner-1',
                guardian_id: OPTED_OUT,
                guardians: { user_id: OTHER_PARENT },
              },
            ],
      guardians: [
        guardian(GUARDIAN, PARENT),
        guardian(OPTED_OUT, OTHER_PARENT, false),
      ],
      parental_consents: [granted(PARENT), granted(OTHER_PARENT)],
    });
    world.rows('profiles').push({
      id: APPROVER,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    proveSecondFactor(world);
    user = { ...PROVEN_SESSION };
    app = await moduleOver(world, [BulkNoticeModule], user);
  }

  const http = () => request(app.getHttpServer());
  const as = (sub: string) => Object.assign(user, { sub });
  const body = (over: Row = {}) => ({
    intent_id: randomUUID(),
    class_id: CLASS,
    title: 'Closing day',
    body: 'School closes on Friday.',
    ...over,
  });
  const author = () => world.named(SEND);
  /** A staff grant in the store: what makes a person a member of a school. */
  const staffAt = (organization_id: string) =>
    world.grant({
      principal_id: APPROVER,
      organization_id,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
    });
  const approver = (organization_id = SCHOOL) => {
    staffAt(organization_id);
    return world.named(APPROVE, { principal_id: APPROVER, organization_id });
  };
  const draft = async () => {
    as(PERSON);
    const response = await http()
      .post('/communication/bulk-notices')
      .send(body())
      .expect(201);
    return (response.body as { id: string }).id;
  };
  const decide = (id: string, decision: 'approve' | 'reject') =>
    http()
      .post(`/communication/bulk-notices/${id}/decision`)
      .send({ decision });

  afterEach(async () => {
    await app?.close();
  });

  it('a stored grant drafts a pending notice that reaches nobody', async () => {
    await start();
    author();
    const audiences = await http()
      .get('/communication/bulk-notices/audiences')
      .expect(200);
    expect(audiences.body).toEqual({
      pagination: 'LIVE_KEYSET',
      items: [{ class_id: CLASS, class_name: 'Form 1' }],
      next_cursor: null,
    });
    await draft();
    expect(world.rows('bulk_notices')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        class_id: CLASS,
        requested_by: PERSON,
        status: 'pending',
        estimated_count: 2,
      }),
    ]);
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
    const mine = await http().get('/communication/bulk-notices').expect(200);
    expect(mine.body).toMatchObject({
      items: [{ title: 'Closing day', status: 'pending' }],
      next_cursor: null,
    });
  });

  it('replays one intent and refuses it with other content', async () => {
    await start();
    author();
    const first = body();
    const post = (value: object) =>
      http().post('/communication/bulk-notices').send(value);
    const one = await post(first).expect(201);
    const two = await post(first).expect(201);
    expect((two.body as Row).id).toBe((one.body as Row).id);
    await post({ ...first, body: 'Other words.' }).expect(409);
    expect(world.rows('bulk_notices')).toHaveLength(1);
  });

  it('finds no class of a sibling school', async () => {
    await start();
    author();
    await http()
      .post('/communication/bulk-notices')
      .send(body({ class_id: SIBLING_CLASS }))
      .expect(404);
    expect(world.rows('bulk_notices')).toEqual([]);
  });

  it.each([
    ['no grant', () => undefined],
    [
      'a grant of another tenant',
      () => world.named(SEND, { tenant_id: OTHER_TENANT }),
    ],
    ['a revoked grant', () => world.revoke(world.named(SEND))],
  ])('refuses %s', async (_name, arrange) => {
    await start();
    arrange();
    await http().post('/communication/bulk-notices').send(body()).expect(403);
    await http().get('/communication/bulk-notices').expect(403);
    await http().get('/communication/bulk-notices/audiences').expect(403);
    await http().get('/communication/bulk-notices/approvals').expect(403);
    expect(world.rows('bulk_notices')).toEqual([]);
  });

  it('lets a second person approve, recording test deliveries only', async () => {
    await start();
    author();
    approver();
    const id = await draft();
    as(APPROVER);
    const queue = await http()
      .get('/communication/bulk-notices/approvals')
      .expect(200);
    expect(queue.body).toMatchObject({
      items: [{ id, requested_by_me: false }],
    });
    const approved = await decide(id, 'approve').expect(200);
    expect(approved.body).toMatchObject({
      status: 'sent',
      recipient_count: 1,
      transport: 'TEST',
    });
    expect(world.rows('bulk_notice_recipients')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        bulk_notice_id: id,
        recipient_user_id: PARENT,
        transport_ref: expect.stringMatching(/^test:/),
      }),
    ]);
    expect(world.rows('notifications')).toEqual([]);
    await decide(id, 'approve').expect(200);
    await decide(id, 'reject').expect(409);
    expect(world.rows('bulk_notice_recipients')).toHaveLength(1);
  });

  it('refuses the author as the approver even with both grants', async () => {
    await start();
    author();
    world.named(APPROVE);
    const id = await draft();
    const refused = await decide(id, 'approve').expect(403);
    expect(JSON.stringify(refused.body)).toContain('SECOND_PERSON');
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  it('refuses an approver of a sibling school and one without a second factor', async () => {
    await start();
    author();
    approver(SIBLING);
    const id = await draft();
    as(APPROVER);
    await decide(id, 'approve').expect(404);
    approver();
    delete user.sessionId;
    await decide(id, 'approve').expect(403);
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
  });

  it('refuses a support session acting as a grant holder', async () => {
    await start();
    author();
    approver();
    const id = await draft();
    as(APPROVER);
    const queue = '/communication/bulk-notices/approvals';
    await http().get(queue).expect(200);
    // The same person and grants, now reached through a support session.
    Object.assign(user, {
      actorSub: '40000000-0000-4000-8000-000000000004',
      impersonationSessionId: '4a000000-0000-4000-8000-00000000004a',
    });
    await http().get(queue).expect(403);
    await decide(id, 'approve').expect(403);
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  it('rejects without recipients and refuses an unreachable audience', async () => {
    await start({ reachable: false });
    author();
    approver();
    const id = await draft();
    as(APPROVER);
    await decide(id, 'approve').expect(422);
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
    const rejected = await decide(id, 'reject').expect(200);
    expect(rejected.body).toMatchObject({ status: 'rejected' });
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  it('answers a sibling school cursor exactly as an unknown one', async () => {
    await start();
    author();
    approver();
    const foreign = { ...klass(randomUUID(), SIBLING), id: SIBLING_CLASS };
    world.rows('bulk_notices').push({
      id: foreign.id,
      tenant_id: TENANT,
      organization_id: SIBLING,
      requested_by: PERSON,
      status: 'pending',
      created_at: new Date(),
    });
    const ask = async (path: string, cursor: string) => {
      const res = await http().get(`${path}?cursor=${cursor}`).expect(400);
      return (res.body as { code?: string }).code;
    };
    for (const path of [
      '/communication/bulk-notices/audiences',
      '/communication/bulk-notices',
    ]) {
      as(PERSON);
      expect(await ask(path, foreign.id)).toBe(await ask(path, randomUUID()));
    }
    as(APPROVER);
    const path = '/communication/bulk-notices/approvals';
    expect(await ask(path, foreign.id)).toBe(await ask(path, randomUUID()));
  });

  it('keeps the next row when the last listed one is decided between pages', async () => {
    await start();
    author();
    approver();
    const stored = (n: number) => ({
      id: `70000000-0000-4000-8000-00000000000${n}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      class_id: CLASS,
      requested_by: PERSON,
      title: `Notice ${n}`,
      body: 'Text',
      status: 'pending',
      estimated_count: 1,
      recipient_count: 0,
      // Newest first is also id order, the order the stand-in store reads.
      created_at: new Date(Date.UTC(2026, 0, 10 - n)),
    });
    world.rows('bulk_notices').push(stored(1), stored(2), stored(3));
    as(APPROVER);
    const page = (query: string) =>
      http().get(`/communication/bulk-notices/approvals${query}`).expect(200);
    const first = await page('?limit=1');
    const cursor = (first.body as { next_cursor: string }).next_cursor;
    Object.assign(world.rows('bulk_notices')[0], { status: 'sent' });
    const second = await page(`?limit=1&cursor=${cursor}`);
    expect(second.body).toMatchObject({ items: [{ title: 'Notice 2' }] });
  });

  const person = { tenant_id: TENANT, person_ref: GUARDIAN };
  const relationship = (state: string) => ({
    id: randomUUID(),
    ...person,
    learner_ref: 'learner-1',
    purpose: 'guardian_messaging',
    state,
    effective_from: new Date('2020-01-01T00:00:00Z'),
    effective_to: null,
  });
  /** Each way the one remaining opted-in guardian is withheld. */
  const withheld: [string, () => unknown][] = [
    ['SMS opt-in off', () => (world.rows('guardians')[0].sms_opt_in = false)],
    [
      'an opted-out preference',
      () =>
        world.rows('comm_preferences').push({
          ...person,
          purpose: 'guardian_messaging',
          channel: 'sms',
          state: 'opted_out',
          version: 1,
          effective_at: new Date('2020-01-01T00:00:00Z'),
        }),
    ],
    [
      'a block of the author',
      () =>
        world.rows('comm_user_blocks').push({
          tenant_id: TENANT,
          blocker_id: PARENT,
          blockee_id: PERSON,
          state: 'active',
        }),
    ],
    [
      'the channel switch off',
      () =>
        world.rows('message_opt_ins').push({
          tenant_id: TENANT,
          user_id: PARENT,
          channel: 'sms',
          is_opted_in: false,
        }),
    ],
    [
      'consent withdrawn in the ledger',
      () => {
        // The same method also answers the second-factor proof; keep that.
        const before = world.db.$queryRaw as (...args: unknown[]) => unknown;
        world.db.$queryRaw = (sql: unknown, ...rest: unknown[]) =>
          JSON.stringify(sql).includes('data_processing_consents')
            ? Promise.resolve([{ user_id: PARENT }])
            : before(sql, ...rest);
      },
    ],
    [
      'a revoked recipient relationship',
      () =>
        world
          .rows('comm_recipient_relationships')
          .push(relationship('revoked')),
    ],
    [
      'a refused parental communication consent',
      () => world.rows('parental_consents').push(refusal('learner-1')),
    ],
  ];

  const refusal = (student_id: string, consent_type = 'communication') => ({
    id: randomUUID(),
    tenant_id: TENANT,
    parent_id: PARENT,
    student_id,
    consent_type,
    granted: false,
  });

  const approveAsSecondPerson = async () => {
    const id = await draft();
    as(APPROVER);
    return { id, response: await decide(id, 'approve') };
  };

  const audited = () =>
    world
      .rows('audit_logs')
      .find(
        (row) => row.action === 'UPDATE' && row.resource_type === 'bulk_notice',
      );

  it('drops an opted-out guardian at approval and records the count', async () => {
    await start();
    author();
    approver();
    const { response } = await approveAsSecondPerson();
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ recipient_count: 1 });
    expect(world.rows('bulk_notice_recipients')).toEqual([
      expect.objectContaining({ recipient_user_id: PARENT }),
    ]);
    expect(audited()?.changes).toMatchObject({ recipients: 1, excluded: 1 });
  });

  it('keeps a guardian whose recipient relationship is current', async () => {
    await start();
    author();
    approver();
    world
      .rows('comm_recipient_relationships')
      .push(relationship('revoked'), relationship('established'));
    const { response } = await approveAsSecondPerson();
    expect(response.body).toMatchObject({ recipient_count: 1 });
  });

  it.each(withheld)('withholds a guardian with %s', async (_name, arrange) => {
    await start();
    author();
    approver();
    arrange();
    const { response } = await approveAsSecondPerson();
    expect(response.status).toBe(422);
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  it('keeps a guardian who refused another consent or for another child', async () => {
    await start();
    author();
    approver();
    world
      .rows('parental_consents')
      .push(refusal('learner-2'), refusal('learner-1', 'photo'));
    const { response } = await approveAsSecondPerson();
    expect(response.body).toMatchObject({ recipient_count: 1 });
  });

  /** Changes the records after approval took the notice, before the send. */
  const betweenApprovalAndSending = (change: () => unknown) => {
    const notices = world.db.bulk_notices as {
      updateMany: (args: unknown) => Promise<unknown>;
    };
    const take = notices.updateMany;
    let changed = false;
    notices.updateMany = async (args: unknown) => {
      const taken = await take(args);
      if (!changed) change();
      changed = true;
      return taken;
    };
  };

  it.each(withheld)(
    'sends nothing when %s arrives between approval and sending',
    async (_name, arrange) => {
      await start();
      author();
      approver();
      betweenApprovalAndSending(arrange);
      const { id, response } = await approveAsSecondPerson();
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: 'sent',
        recipient_count: 0,
        left_out: { will_receive: 0, total: null, by_reason: null },
      });
      expect(world.rows('bulk_notice_recipients')).toEqual([
        expect.objectContaining({
          recipient_user_id: PARENT,
          transport_ref: expect.stringMatching(/^test:not-sent-consent:/),
        }),
      ]);
      expect(world.rows('bulk_notices')[0]).toMatchObject({
        recipient_count: 0,
      });
      // Repeating the decision, even once consent is back, sends nothing.
      world.rows('guardians')[0].sms_opt_in = true;
      await decide(id, 'approve').expect(200);
      expect(world.rows('bulk_notice_recipients')).toHaveLength(1);
    },
  );

  /** `count` further guardians of the class, each with one way to be left out. */
  const addGuardians = (count: number, sms_opt_in: boolean) =>
    Array.from({ length: count }, () => {
      const guardianId = randomUUID();
      const userId = randomUUID();
      world.rows('guardians').push(guardian(guardianId, userId, sms_opt_in));
      world.rows('student_guardians').push({
        id: randomUUID(),
        tenant_id: TENANT,
        student_id: 'learner-1',
        guardian_id: guardianId,
        guardians: { user_id: userId },
      });
      world.rows('parental_consents').push(granted(userId));
      return userId;
    });

  const queued = async () => {
    as(APPROVER);
    const queue = await http()
      .get('/communication/bulk-notices/approvals')
      .expect(200);
    return (queue.body as { items: Row[] }).items[0];
  };

  it('tells the approver only who will receive it when under 5 are left out', async () => {
    await start();
    author();
    approver();
    await draft();
    const item = await queued();
    expect(item.left_out).toEqual({
      will_receive: 1,
      total: null,
      by_reason: null,
    });
    // The drafting-time count would give the left-out number by subtraction.
    expect(item.estimated_count).toBe(1);
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
    as(PERSON);
    const mine = await http().get('/communication/bulk-notices').expect(200);
    expect((mine.body as { items: Row[] }).items[0].left_out).toBeUndefined();
  });

  it('counts per kind of reason for 5 or more, naming nobody', async () => {
    await start();
    author();
    approver();
    addGuardians(3, false);
    const [blocked] = addGuardians(1, true);
    world.rows('comm_user_blocks').push({
      tenant_id: TENANT,
      blocker_id: blocked,
      blockee_id: PERSON,
      state: 'active',
    });
    await draft();
    const item = await queued();
    expect(item.left_out).toEqual({
      will_receive: 1,
      total: 5,
      by_reason: [
        { reason: 'blocked', count: 1 },
        { reason: 'opted_out', count: 4 },
      ],
    });
    expect(JSON.stringify(item)).not.toContain(blocked);
    const decided = await decide(item.id as string, 'approve').expect(200);
    expect(decided.body).toMatchObject({
      recipient_count: 1,
      left_out: item.left_out,
    });
  });

  it('gives the approver no drafting-time count in a decision answer', async () => {
    await start();
    author();
    approver();
    const first = await draft();
    const second = await draft();
    as(APPROVER);
    const approved = await decide(first, 'approve').expect(200);
    expect(approved.body).toMatchObject({
      estimated_count: 1,
      recipient_count: 1,
      left_out: { will_receive: 1, total: null, by_reason: null },
    });
    const rejected = await decide(second, 'reject').expect(200);
    expect(rejected.body).toMatchObject({ estimated_count: 0 });
    expect((rejected.body as Row).left_out).toBeUndefined();
  });

  it('withholds a parent who never answered the communication consent', async () => {
    await start();
    author();
    approver();
    world.rows('parental_consents').splice(0, 1);
    const { response } = await approveAsSecondPerson();
    expect(response.status).toBe(422);
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  /** A second guardian record bound to the parent's account. */
  const secondRecord = (sms_opt_in: boolean) => {
    const id = randomUUID();
    world.rows('guardians').push(guardian(id, PARENT, sms_opt_in));
    return id;
  };

  it.each<[string, () => unknown]>([
    ['SMS opt-in off', () => secondRecord(false)],
    [
      'an opted-out preference',
      () =>
        world.rows('comm_preferences').push({
          ...person,
          person_ref: secondRecord(true),
          purpose: 'guardian_messaging',
          channel: 'sms',
          state: 'opted_out',
          version: 1,
          effective_at: new Date('2020-01-01T00:00:00Z'),
        }),
    ],
  ])(
    'withholds an account with %s on another guardian record',
    async (_name, arrange) => {
      await start();
      author();
      approver();
      arrange();
      const { response } = await approveAsSecondPerson();
      expect(response.status).toBe(422);
      expect(world.rows('bulk_notice_recipients')).toEqual([]);
    },
  );

  it.each([
    ['refused', false],
    ['never answered', undefined],
  ])(
    'keeps a parent of two children when one is consented and one %s',
    async (_name, other) => {
      await start();
      author();
      approver();
      world.rows('student_enrollments').push({
        ...world.rows('student_enrollments')[0],
        id: randomUUID(),
        student_id: 'learner-2',
      });
      world.rows('students').push({
        ...world.rows('students')[0],
        id: 'learner-2',
      });
      world.rows('student_guardians').push({
        ...world.rows('student_guardians')[0],
        id: randomUUID(),
        student_id: 'learner-2',
      });
      if (other === false) {
        world.rows('parental_consents').push(refusal('learner-2'));
      }
      const { response } = await approveAsSecondPerson();
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ recipient_count: 1 });
    },
  );

  it('sends nothing despite a refusal to a notice that calls itself an emergency', async () => {
    await start();
    author();
    approver();
    world.rows('parental_consents')[0].granted = false;
    as(PERSON);
    const response = await http()
      .post('/communication/bulk-notices')
      .send(body({ title: 'EMERGENCY', body: 'Safety notice.' }))
      .expect(201);
    as(APPROVER);
    await decide((response.body as Row).id as string, 'approve').expect(422);
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  it('refuses a decision from a person with no grant', async () => {
    await start();
    author();
    const id = await draft();
    as(APPROVER);
    await decide(id, 'approve').expect(403);
    expect(world.rows('bulk_notices')[0]).toMatchObject({ status: 'pending' });
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });

  it('never dispatches a rejected notice', async () => {
    await start();
    author();
    approver();
    const id = await draft();
    as(APPROVER);
    await decide(id, 'reject').expect(200);
    await decide(id, 'approve').expect(409);
    expect(world.rows('bulk_notice_recipients')).toEqual([]);
  });
});
