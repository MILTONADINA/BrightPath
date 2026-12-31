import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  ADMIN,
  STAFF,
  TENANT_A,
  SCHOOL_A,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { AcademicPublicationPolicyController } from './academic-publication-policy.controller';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import {
  FakeAcademicDb,
  actorFor,
  TEACHER,
  uuid,
} from './academic-publication.spec-helper';

const drafter = actorFor(TEACHER);
const values = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

function setup() {
  const db = new FakeAcademicDb();
  return { db, service: new AcademicPublicationPolicyService(db.asPrisma()) };
}

const second = { ...drafter, actorId: uuid() };
const policies = (db: FakeAcademicDb) =>
  db.rows('academic_publication_policies');

it('AC1 one person can no longer draft and sign the school policy', async () => {
  const { service } = setup();
  const row = await service.draft(drafter, values, uuid());
  await expect(service.sign(drafter, row.id, uuid())).rejects.toMatchObject({
    status: 403,
  });
});

describe('AC2 the drafter never signs (PPS-1..PPS-3)', () => {
  it('records the drafter on a new draft', async () => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    expect(db.rows('academic_publication_intents')[0]).toMatchObject({
      operation_id: 'academic.policy.draft',
      actor_id: drafter.actorId,
      result_ref: row.id,
    });
  });

  it('refuses the drafter with SELF_SIGN_FORBIDDEN and changes nothing', async () => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    await expect(service.sign(drafter, row.id, uuid())).rejects.toMatchObject({
      status: 403,
      response: { code: 'ACADEMIC.POLICY.SELF_SIGN_FORBIDDEN' },
    });
    expect(policies(db)[0]).toMatchObject({ signed_at: null, signed_by: null });
    expect(db.rows('audit_logs').map((r) => r.action)).toEqual([
      'academic.policy.draft',
    ]);
  });

  it('lets a second holder of the same school capability sign', async () => {
    const { service } = setup();
    const row = await service.draft(drafter, values, uuid());
    await expect(service.sign(second, row.id, uuid())).resolves.toMatchObject({
      signed_by: second.actorId,
    });
  });

  it('refuses a draft with no recorded drafter with DRAFTER_UNRECORDED', async () => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    db.tables.academic_publication_intents = [];
    await expect(service.sign(second, row.id, uuid())).rejects.toMatchObject({
      status: 409,
      response: { code: 'ACADEMIC.POLICY.DRAFTER_UNRECORDED' },
    });
    expect(policies(db)[0].signed_at).toBeNull();
  });

  it('answers 404, not a drafter refusal, for another school', async () => {
    const { service } = setup();
    const row = await service.draft(drafter, values, uuid());
    await expect(
      service.sign({ ...drafter, organizationId: uuid() }, row.id, uuid()),
    ).rejects.toMatchObject({ code: 'ACADEMIC.POLICY.NOT_FOUND' });
  });
});

describe('AC3 the pending draft read (PPS-4)', () => {
  const unsigned = {
    id: 'pending-1',
    tenant_id: drafter.tenantId,
    organization_id: drafter.organizationId,
    version: 2,
    ...values,
    signed_at: null,
    signed_by: null,
    superseded_at: null,
  };
  const draftedBy = (id: string) => ({
    tenant_id: drafter.tenantId,
    organization_id: drafter.organizationId,
    operation_id: 'academic.policy.draft',
    actor_id: drafter.actorId,
    result_ref: id,
  });
  const signed = {
    ...unsigned,
    id: 'signed-1',
    version: 1,
    signed_at: new Date(),
    signed_by: second.actorId,
  };

  async function read(rows: Record<string, unknown>[], who = second) {
    const { db, service } = setup();
    db.tables.academic_publication_policies = rows;
    db.tables.academic_publication_intents = rows.map((r) =>
      draftedBy(String(r.id)),
    );
    return service.pendingDraft(who);
  }

  it('returns the newest signable draft to a second holder, marked as not theirs', async () => {
    const newest = { ...unsigned, id: 'pending-2', version: 3 };
    await expect(read([signed, unsigned, newest])).resolves.toMatchObject({
      draft: {
        id: 'pending-2',
        drafted_by: drafter.actorId,
        drafted_by_you: false,
      },
    });
    await expect(read([unsigned], drafter)).resolves.toMatchObject({
      draft: { drafted_by_you: true },
    });
  });

  it.each([
    ['another school', { ...second, organizationId: uuid() }],
    ['another tenant', { ...second, tenantId: uuid() }],
  ])('returns nothing to %s', async (_label, who) => {
    await expect(read([unsigned], who)).resolves.toEqual({ draft: null });
  });

  it.each([
    ['an already signed row', { signed_at: new Date(), signed_by: 'x' }],
    ['a superseded row', { superseded_at: new Date() }],
  ])('never offers %s', async (_label, change) => {
    await expect(read([{ ...unsigned, ...change }])).resolves.toEqual({
      draft: null,
    });
  });

  it('never offers a draft older than the signed version', async () => {
    await expect(read([{ ...signed, version: 5 }, unsigned])).resolves.toEqual({
      draft: null,
    });
  });

  it.each([
    ['school', { organization_id: uuid() }],
    ['tenant', { tenant_id: uuid() }],
  ])(
    'a signed version of another %s does not hide this draft',
    async (_label, scope) => {
      await expect(
        read([{ ...signed, version: 9, ...scope }, unsigned]),
      ).resolves.toMatchObject({ draft: { id: 'pending-1' } });
    },
  );
});

describe('AC3 only a holder of the school capability (PPS-2, PPS-4)', () => {
  function route() {
    const store = grantStoreFake();
    const db = Object.assign(new FakeAcademicDb(), store);
    seedGrant(store, {
      principal_id: ADMIN,
      role: 'school_administrator',
      granted_by: STAFF,
    });
    store.profiles.rows.find((r) => r.id === ADMIN)!.organization_id = SCHOOL_A;
    seedGrant(store, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
    });
    store.profiles.rows.find((r) => r.id === STAFF)!.organization_id = SCHOOL_A;
    db.tables.academic_publication_policies = [
      {
        id: uuid(),
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        version: 1,
        signed_at: null,
        superseded_at: null,
      },
    ];
    const prisma = db.asPrisma();
    const controller = new AcademicPublicationPolicyController(
      prisma,
      new AcademicPublicationPolicyService(prisma),
    );
    const request = (sub: string) =>
      Object.assign({ user: { sub, tenant_id: TENANT_A } });
    return { db, controller, request };
  }

  it('shows the pending draft to the holder and nothing to a person without the capability', async () => {
    const { controller, request } = route();
    await expect(controller.pending(request(ADMIN))).resolves.toMatchObject({
      draft: { version: 1, drafted_by_you: false },
    });
    await expect(controller.pending(request(STAFF))).rejects.toMatchObject({
      status: 403,
    });
  });

  it('refuses a signature from a person without the capability', async () => {
    const { db, controller, request } = route();
    await expect(
      controller.sign(request(STAFF), String(policies(db)[0].id), {
        'idempotency-key': uuid(),
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(policies(db)[0].signed_at).toBeNull();
  });
});

describe('PPS-6 release runtime', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it.each(['pending', 'draft', 'sign'] as const)(
    'refuses the %s operation',
    (handler) => {
      process.env.NODE_ENV = 'production';
      const context = new ExecutionContextHost(
        [],
        AcademicPublicationPolicyController,
        AcademicPublicationPolicyController.prototype[handler],
      );
      expect(() =>
        new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
      ).toThrow(expect.objectContaining({ status: 503 }));
    },
  );
});

describe('AC4 durable intent (PPS-5)', () => {
  it('applies a replayed draft once and refuses the key with another body', async () => {
    const { db, service } = setup();
    const key = uuid();
    const first = await service.draft(drafter, values, key);
    await expect(service.draft(drafter, values, key)).resolves.toMatchObject({
      id: first.id,
    });
    expect(policies(db)).toHaveLength(1);
    expect(db.rows('audit_logs')).toHaveLength(1);
    await expect(
      service.draft(
        drafter,
        { ...values, bulk_grade_draft_enabled: true },
        key,
      ),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(policies(db)).toHaveLength(1);
  });

  it('answers a replayed sign with the original result, and refuses the key for another draft', async () => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    const other = await service.draft(drafter, values, uuid());
    const key = uuid();
    await service.sign(second, row.id, key);
    await expect(service.sign(second, row.id, key)).resolves.toMatchObject({
      id: row.id,
      signed_by: second.actorId,
    });
    expect(
      db.rows('audit_logs').filter((r) => r.action === 'academic.policy.sign'),
    ).toHaveLength(1);
    await expect(service.sign(second, other.id, key)).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('keeps one person key from answering another person', async () => {
    const { db, service } = setup();
    const key = uuid();
    await service.draft(drafter, values, key);
    await service.draft(second, values, key);
    expect(policies(db)).toHaveLength(2);
  });

  it('reports a signing update that matched no row as a policy conflict', async () => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    const commit = db.$transaction.bind(db);
    db.$transaction = (effect) =>
      commit(() =>
        effect(
          new Proxy(db, {
            get: (target, name, receiver): unknown =>
              name === 'academic_publication_policies'
                ? {
                    ...Object.assign({}, Reflect.get(target, name, receiver)),
                    updateMany: () => Promise.resolve({ count: 0 }),
                  }
                : Reflect.get(target, name, receiver),
          }),
        ),
      );
    await expect(service.sign(second, row.id, uuid())).rejects.toMatchObject({
      code: 'ACADEMIC.POLICY.CONFLICT',
    });
  });

  const serializationFailure = () =>
    new Prisma.PrismaClientKnownRequestError('serialization failure', {
      code: 'P2034',
      clientVersion: 'test',
    });

  it('answers the loser of a same-key race with the winner result', async () => {
    const { db, service } = setup();
    const key = uuid();
    const commit = db.$transaction.bind(db);
    db.$transaction = async () => {
      db.$transaction = commit;
      await service.draft(drafter, values, key);
      throw serializationFailure();
    };
    await expect(service.draft(drafter, values, key)).resolves.toMatchObject({
      version: 1,
    });
    expect(policies(db)).toHaveLength(1);
  });

  it('reports a lost race with no winner as a policy conflict', async () => {
    const { db, service } = setup();
    db.$transaction = () => Promise.reject(serializationFailure());
    await expect(service.draft(drafter, values, uuid())).rejects.toMatchObject({
      code: 'ACADEMIC.POLICY.CONFLICT',
    });
  });
});
