import type { ExecutionContext } from '@nestjs/common';
import { Logger, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { LEARNER_MEMBERSHIP_ENABLED_OPERATIONS } from './learner-membership-operations';
import {
  policyReferenceReplay,
  policyVersionReplay,
} from './progression-policy-replay.helper';
import { ProgressionPolicyModule } from './progression-policy.module';
import {
  buildProgressionPolicyWorld,
  policySnapshotFor,
  sessionGuard,
  type PolicyPerson,
  NAMED_POLICY_OPERATION,
} from './testing/progression-policy-world';

/**
 * Feature 22 FR-012 policy publication through HTTP (J165). The enabled set is
 * overridden in this test module only; the compiled set stays empty (see
 * progression-policies.release-gate.spec.ts).
 */
const BASE = '/progression/policy-versions';
const record = {
  reason_ref: 'school/decision-reason-1',
  evidence_ref: 'school/recorded-evidence-1',
  provenance_ref: 'school/evidence-source-1',
};
const draftBody = (over: Record<string, unknown> = {}) => ({
  ...record,
  intent_id: randomUUID(),
  effective_from: '2027-01-01',
  rule_ref: 'school/progression/rules-v2',
  required_evidence: ['final_results'],
  notice_ref: 'school/notice-v1',
  appeal_ref: 'school/appeal-v1',
  ...over,
});
const approvalBody = (over: Record<string, unknown> = {}) => ({
  ...record,
  intent_id: randomUUID(),
  base_version_id: null,
  ...over,
});

let apps: INestApplication[] = [];
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(async () => {
  await Promise.all(apps.map((app) => app.close()));
  apps = [];
});

async function fixture(options: { nobodyNamed?: boolean } = {}) {
  // Access grants only: nobody here holds a role-label row.
  const p = buildProgressionPolicyWorld({ grantOnly: true });
  // The fake seeds one approved policy; these tests start with none.
  p.world.prisma.tables.progression_policy_versions = [];
  const people = new Map<string, PolicyPerson>();
  const register = (label: string, who: PolicyPerson) => {
    people.set(label, who);
    return who;
  };
  const drafter = register('drafter', p.person());
  register('label', p.labelOnly());
  const approver = register('approver', p.person());
  register('second', { ...drafter, session: 'session-2' });
  for (const [label, who] of Object.entries({ drafter, approver })) {
    register(`${label}-expired`, { ...who, proofUntil: Date.now() - 1 });
    register(`${label}-missing`, { ...who, proofUntil: null });
  }
  const unnamed = register('unnamed', p.person());
  const namedOnly = register('namedOnly', p.person());
  const administrator = register('administrator', p.person());
  const sibling = register(
    'sibling',
    p.person(p.world.ids.tenant, p.world.ids.sibling),
  );
  const foreign = register(
    'foreign',
    p.person(p.otherTenant, p.otherTenantSchool),
  );
  p.grantDrafting(drafter);
  p.grantDrafting(sibling);
  p.grantDrafting(foreign);
  p.grantRow(administrator, p.world.ids.school, {
    role: 'school_administrator',
    operations: ['BP-GRANT-ISSUE-001'],
  });
  if (!options.nobodyNamed) {
    p.name(drafter);
    p.name(approver);
    p.name(namedOnly);
    p.name(sibling);
    p.name(foreign);
  }
  register('impersonating', { ...drafter, impersonatedBy: randomUUID() });
  register('noSchool', { ...drafter, schoolId: null });

  const moduleRef = await Test.createTestingModule({
    imports: [ProgressionPolicyModule],
  })
    .overrideProvider(PrismaService)
    .useValue(p.world.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(sessionGuard(people, Date.now() + 60_000))
    .overrideProvider(LEARNER_MEMBERSHIP_ENABLED_OPERATIONS)
    .useValue(
      new Set([
        'PROGRESSION_POLICY_DRAFT',
        'PROGRESSION_POLICY_APPROVE',
        'PROGRESSION_POLICY_LIST',
        'PROGRESSION_POLICY_READ',
        'PROGRESSION_POLICY_REFERENCE_ADD',
        'PROGRESSION_POLICY_REFERENCE_LIST',
      ]),
    )
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS));
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  apps.push(app);

  const post = (as: string, path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .set('x-test-person', as)
      .set(
        'Idempotency-Key',
        'intent_id' in body ? String(body.intent_id) : randomUUID(),
      )
      .send(body);
  const get = (as: string, path: string) =>
    request(app.getHttpServer()).get(path).set('x-test-person', as);
  const draft = async (over: Record<string, unknown> = {}) => {
    const response = await post('drafter', BASE, draftBody(over));
    expect({ status: response.status, body: response.body }).toMatchObject({
      status: 201,
    });
    return String(response.body.id);
  };
  const approve = (as: string, id: string, body = approvalBody()) =>
    post(as, `${BASE}/${id}/approve`, body);
  const versions = () => p.world.prisma.rows('progression_policy_versions');
  return {
    ...p,
    app,
    drafter,
    approver,
    unnamed,
    post,
    get,
    draft,
    approve,
    versions,
  };
}

it('FR-012(g) requires live proof, deduplicates lost answers and separates sessions', async () => {
  const f = await fixture();
  const body = draftBody();
  await f.post('label', BASE, body).expect(403);
  for (const suffix of ['missing', 'expired'])
    await f.post(`drafter-${suffix}`, BASE, body).expect(403);
  expect(f.versions()).toHaveLength(0);
  const first = await f.post('drafter', BASE, body).expect(201);
  const id = String(first.body.id);
  expect(await f.draft()).toBe(id);
  expect(f.versions()).toHaveLength(1);
  const approval = approvalBody();
  for (const caller of ['second', 'approver-expired', 'approver-missing'])
    await f.approve(caller, id, approval).expect(403);
  await f.approve('approver', id, approval).expect(201);
  expect((await f.get('drafter', `${BASE}/${id}`)).body.status).toBe(
    'approved',
  );
});

it('FR-012(g) changed evidence supersedes the older draft for approval', async () => {
  const f = await fixture();
  const id = await f.draft();
  expect(await f.draft({ evidence_ref: 'school/new' })).not.toBe(id);
  await f.approve('approver', id).expect(422);
});

const code = (response: { body: { error?: { code?: string } } }) =>
  response.body.error?.code;

describe('FR-012 (a)(b) approval by a second school-named person', () => {
  it('admits people who hold access_grants rows only, no role-label row', async () => {
    const f = await fixture();
    for (const who of [f.drafter, f.approver])
      await expect(
        f.world.prisma.user_roles.findFirst({
          where: {
            tenant_id: who.tenantId,
            organization_id: who.schoolId,
            user_id: who.id,
          },
        }),
      ).resolves.toBeNull();
    const id = await f.draft();
    expect((await f.approve('approver', id)).status).toBe(201);
  });

  it('drafts, then a second named person approves; tenant, school and drafter come from the server', async () => {
    const f = await fixture();
    const id = await f.draft();
    const response = await f.approve('approver', id);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ id, status: 'approved' });
    expect(f.versions()).toEqual([
      expect.objectContaining({
        id,
        tenant_id: f.world.ids.tenant,
        organization_id: f.world.ids.school,
        status: 'approved',
        drafted_by: f.drafter.id,
        approved_by: f.approver.id,
      }),
    ]);
    expect(f.world.audits('progression.policy.approved')).toEqual([
      expect.objectContaining({ user_id: f.approver.id, resource_id: id }),
    ]);
  });

  it('refuses the drafter approving their own version although the school named them', async () => {
    const f = await fixture();
    const id = await f.draft();
    const response = await f.approve('drafter', id);
    expect([response.status, code(response)]).toEqual([
      403,
      'APPROVER_OWN_WORK',
    ]);
    expect(f.versions()[0].status).toBe('draft');
  });

  it('refuses a version whose drafter was never recorded', async () => {
    const f = await fixture();
    const id = await f.draft();
    delete f.versions()[0].drafted_by;
    const response = await f.approve('approver', id);
    expect([response.status, code(response)]).toEqual([
      403,
      'APPROVER_WORK_AUTHOR_UNKNOWN',
    ]);
    expect(f.versions()[0].status).toBe('draft');
  });

  it('refuses a person the school did not name, a school administrator included, and hides whether the draft exists', async () => {
    const f = await fixture();
    const id = await f.draft();
    for (const who of ['unnamed', 'administrator']) {
      const existing = await f.approve(who, id);
      const missing = await f.approve(who, randomUUID());
      expect([who, existing.status, code(existing)]).toEqual([
        who,
        403,
        'APPROVER_NOT_NAMED',
      ]);
      expect([missing.status, code(missing)]).toEqual([
        403,
        'APPROVER_NOT_NAMED',
      ]);
    }
    expect(f.versions()[0].status).toBe('draft');
  });

  it('still drafts when nobody is named, and refuses only the approval step', async () => {
    const f = await fixture({ nobodyNamed: true });
    const id = await f.draft();
    const response = await f.approve('approver', id);
    expect([response.status, code(response)]).toEqual([
      403,
      'APPROVER_NOT_NAMED_YET',
    ]);
    expect(f.versions()[0].status).toBe('draft');
  });

  it('lets two school-named people draft, list, read and approve with no older operation grant', async () => {
    const f = await fixture();
    f.world.prisma.tables.access_grants = f.world.prisma
      .rows('access_grants')
      .filter(
        (grant) =>
          grant.role === 'teacher' ||
          (Array.isArray(grant.operations) &&
            grant.operations.includes(NAMED_POLICY_OPERATION)),
      );
    const drafted = await f.post('namedOnly', BASE, draftBody());
    expect([drafted.status, code(drafted)]).toEqual([201, undefined]);
    const id = String(drafted.body.id);
    const listed = await f.get('approver', BASE);
    expect([listed.status, listed.body.data]).toEqual([
      200,
      [expect.objectContaining({ id, status: 'draft' })],
    ]);
    // INV-VERIFY-202: the list states that it pages live rows by cursor.
    expect(listed.body.pagination).toBe('LIVE_KEYSET');
    const read = await f.get('approver', `${BASE}/${id}`);
    expect([read.status, read.body.id]).toEqual([200, id]);
    const own = await f.approve('namedOnly', id);
    expect([own.status, code(own)]).toEqual([403, 'APPROVER_OWN_WORK']);
    expect((await f.approve('approver', id)).status).toBe(201);
    expect(f.versions()[0].status).toBe('approved');
  });

  it('refuses a draft, a list and a read to a person named only for another school or family', async () => {
    const f = await fixture();
    const id = await f.draft();
    f.name(f.unnamed, f.world.ids.sibling);
    f.grantRow(f.unnamed, f.world.ids.school, {
      operations: [approverOperation('academic.assessment_policy')],
    });
    for (const response of [
      await f.post('unnamed', BASE, draftBody()),
      await f.get('unnamed', BASE),
      await f.get('unnamed', `${BASE}/${id}`),
    ]) {
      expect([response.status, code(response)]).toEqual([
        403,
        ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
      ]);
    }
    expect(f.versions()).toHaveLength(1);
  });

  it('refuses a draft, a list and a read to a person neither named nor granted, a school administrator included', async () => {
    const f = await fixture();
    const id = await f.draft();
    for (const who of ['unnamed', 'administrator']) {
      for (const response of [
        await f.post(who, BASE, draftBody()),
        await f.get(who, BASE),
        await f.get(who, `${BASE}/${id}`),
      ]) {
        expect([who, response.status, code(response)]).toEqual([
          who,
          403,
          ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
        ]);
      }
    }
    expect(f.versions()).toHaveLength(1);
  });
});

describe('FR-012 (d) server-derived scope', () => {
  it('answers not found to a named approver of a sibling school or another tenant, and lists nothing of theirs', async () => {
    const f = await fixture();
    const id = await f.draft();
    for (const who of ['sibling', 'foreign']) {
      for (const response of [
        await f.approve(who, id),
        await f.get(who, `${BASE}/${id}`),
      ]) {
        expect([who, response.status, code(response)]).toEqual([
          who,
          404,
          ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
        ]);
      }
      const list = await f.get(who, BASE);
      expect(list.body).toMatchObject({ data: [], complete: true });
    }
    expect(f.versions()[0].status).toBe('draft');
  });

  it('refuses a caller-supplied tenant or school id in a body or a query, with no effect', async () => {
    const f = await fixture();
    const id = await f.draft();
    for (const field of ['tenant_id', 'organization_id', 'drafted_by']) {
      const extra = { [field]: f.otherTenant };
      for (const response of [
        await f.post('drafter', BASE, draftBody(extra)),
        await f.approve('approver', id, approvalBody(extra)),
        await f.get('drafter', `${BASE}?${field}=${f.otherTenant}`),
      ]) {
        expect([field, response.status]).toEqual([field, 400]);
      }
    }
    expect(f.versions()).toHaveLength(1);
    expect(f.versions()[0].status).toBe('draft');
  });

  it('refuses an impersonated session and a request with no resolved school', async () => {
    const f = await fixture();
    for (const who of ['impersonating', 'noSchool']) {
      const response = await f.post(who, BASE, draftBody());
      expect([who, response.status, code(response)]).toEqual([
        who,
        403,
        ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
      ]);
    }
    expect(f.versions()).toHaveLength(0);
  });
});

describe('FR-012 (e) intent, idempotency key and paging', () => {
  it('gives a replayed draft and a replayed approval exactly one effect', async () => {
    const f = await fixture();
    const body = draftBody();
    const first = await f.post('drafter', BASE, body);
    const again = await f.post('drafter', BASE, body);
    expect(again.body).toEqual(first.body);
    expect(f.versions()).toHaveLength(1);
    const approval = approvalBody();
    const id = String(first.body.id);
    const approved = await f.approve('approver', id, approval);
    const replayed = await f.approve('approver', id, approval);
    expect(replayed.body).toEqual(approved.body);
    expect(f.world.audits('progression.policy.approved')).toHaveLength(1);
    const changed = await f.post('drafter', BASE, {
      ...body,
      rule_ref: 'school/other-rule',
    });
    expect([changed.status, code(changed)]).toEqual([
      409,
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    ]);
  });

  it('requires an Idempotency-Key on both writes', async () => {
    const f = await fixture();
    for (const path of [BASE, `${BASE}/${randomUUID()}/approve`]) {
      const response = await request(f.app.getHttpServer())
        .post(path)
        .set('x-test-person', 'drafter')
        .send(path === BASE ? draftBody() : approvalBody());
      expect(response.status).toBe(400);
    }
    expect(f.versions()).toHaveLength(0);
  });

  it('pages the list at most 100 at a time and reads one version by id', async () => {
    const f = await fixture();
    for (let version = 1; version <= 101; version += 1) {
      f.world.prisma.seed('progression_policy_versions', {
        tenant_id: f.world.ids.tenant,
        organization_id: f.world.ids.school,
        version,
        status: 'draft',
        effective_from: new Date('2027-01-01'),
        effective_to: null,
        rule_ref: `school/rule-${version}`,
        required_evidence: [],
        notice_ref: 'school/notice',
        appeal_ref: 'school/appeal',
      });
    }
    expect((await f.get('drafter', `${BASE}?limit=101`)).status).toBe(400);
    const first = await f.get('drafter', `${BASE}?limit=100`);
    expect(first.body.data).toHaveLength(100);
    expect(first.body).toMatchObject({ next_cursor: 100, complete: false });
    const rest = await f.get('drafter', `${BASE}?limit=100&cursor=100`);
    expect(rest.body).toMatchObject({ next_cursor: null, complete: true });
    expect(rest.body.data).toHaveLength(1);
    const one = await f.get('drafter', `${BASE}/${first.body.data[0].id}`);
    expect([one.status, one.body.version]).toEqual([200, 1]);
    const missing = await f.get('drafter', `${BASE}/${randomUUID()}`);
    expect([missing.status, code(missing)]).toEqual([
      404,
      ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    ]);
  });
});

describe('FR-012 (f) the school keeps its own references', () => {
  const REFERENCES = '/progression/policy-references';
  const reference = (over: Record<string, unknown> = {}) => ({
    intent_id: randomUUID(),
    kind: 'rule',
    title: 'Progression rules 2027',
    body: 'Signed copy in the head teacher office, file 12',
    ...over,
  });
  const cited = (f: Awaited<ReturnType<typeof fixture>>, as: string) =>
    Promise.all(
      (['rule', 'evidence', 'notice', 'appeal'] as const).map(async (kind) => {
        const made = await f.post(as, REFERENCES, reference({ kind }));
        expect([kind, made.status]).toEqual([kind, 201]);
        return [kind, String(made.body.code)] as const;
      }),
    ).then((pairs) => {
      const by = Object.fromEntries(pairs) as Record<
        'rule' | 'evidence' | 'notice' | 'appeal',
        string
      >;
      return {
        record: {
          reason_ref: by.evidence,
          evidence_ref: by.evidence,
          provenance_ref: by.evidence,
        },
        policy: {
          rule_ref: by.rule,
          required_evidence: [by.evidence],
          notice_ref: by.notice,
          appeal_ref: by.appeal,
        },
      };
    });
  const empty = async () => {
    const f = await fixture();
    f.world.prisma.tables.progression_policy_references = [];
    return f;
  };

  it('starts from nothing: a reference of each kind, a draft that cites them, the approval by a second person', async () => {
    const f = await empty();
    const refused = await f.post('drafter', BASE, draftBody());
    expect(refused.status).toBe(400);
    expect(f.versions()).toHaveLength(0);
    const own = await cited(f, 'drafter');
    const id = await f.draft({ ...own.record, ...own.policy });
    const approved = await f.approve(
      'approver',
      id,
      approvalBody({ ...own.record }),
    );
    expect([approved.status, approved.body.status]).toEqual([201, 'approved']);
    expect(f.world.audits('progression.policy.reference.added')).toHaveLength(
      4,
    );
  });

  it('shows and accepts nothing of a sibling school or another tenant', async () => {
    const f = await empty();
    const own = await cited(f, 'drafter');
    for (const who of ['sibling', 'foreign']) {
      expect((await f.get(who, REFERENCES)).body).toMatchObject({
        data: [],
        complete: true,
      });
      const theirs = await cited(f, who);
      for (const body of [
        draftBody({ ...theirs.record, ...theirs.policy, ...own.record }),
        draftBody({ ...theirs.record, ...own.policy }),
      ])
        expect([who, (await f.post(who, BASE, body)).status]).toEqual([
          who,
          400,
        ]);
    }
    expect(f.versions()).toHaveLength(0);
  });

  it('refuses a reference of another kind in every place, and a decision record that is not evidence', async () => {
    const f = await empty();
    const own = await cited(f, 'drafter');
    const right = { ...own.record, ...own.policy };
    for (const wrong of [
      { rule_ref: right.notice_ref },
      { notice_ref: right.appeal_ref },
      { appeal_ref: right.rule_ref },
      { required_evidence: [right.rule_ref] },
      { reason_ref: right.rule_ref },
      { evidence_ref: right.notice_ref },
      { provenance_ref: right.appeal_ref },
    ]) {
      const response = await f.post(
        'drafter',
        BASE,
        draftBody({ ...right, ...wrong }),
      );
      expect([Object.keys(wrong), response.status]).toEqual([
        Object.keys(wrong),
        400,
      ]);
    }
    expect(f.versions()).toHaveLength(0);
    const id = await f.draft(right);
    const response = await f.approve(
      'approver',
      id,
      approvalBody({ ...own.record, evidence_ref: right.rule_ref }),
    );
    expect(response.status).toBe(400);
    expect(f.versions()[0].status).toBe('draft');
  });

  it('is added only by a person who may draft, with a fresh second factor, as themself', async () => {
    const f = await empty();
    for (const who of [
      'label',
      'unnamed',
      'administrator',
      'impersonating',
      'noSchool',
      'drafter-missing',
      'drafter-expired',
    ])
      expect([
        who,
        (await f.post(who, REFERENCES, reference())).status,
      ]).toEqual([who, 403]);
    for (const extra of ['tenant_id', 'organization_id', 'added_by', 'code'])
      expect([
        extra,
        (
          await f.post(
            'drafter',
            REFERENCES,
            reference({ [extra]: f.otherTenant }),
          )
        ).status,
      ]).toEqual([extra, 400]);
    for (const blank of [{ title: '  ' }, { body: ' ' }, { kind: 'policy' }])
      expect(
        (await f.post('drafter', REFERENCES, reference(blank))).status,
      ).toBe(400);
    for (const who of ['label', 'unnamed', 'administrator', 'impersonating'])
      expect([who, (await f.get(who, REFERENCES)).status]).toEqual([who, 403]);
    expect(f.world.prisma.rows('progression_policy_references')).toEqual([]);
  });

  it('answers a repeat with the first record and refuses other content under the same id', async () => {
    const f = await empty();
    const body = reference();
    const first = await f.post('drafter', REFERENCES, body);
    const again = await f.post('drafter', REFERENCES, body);
    expect([again.status, again.body]).toEqual([201, first.body]);
    const changed = await f.post('drafter', REFERENCES, {
      ...body,
      title: 'Other rules',
    });
    expect([changed.status, code(changed)]).toEqual([
      409,
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    ]);
    expect(f.world.prisma.rows('progression_policy_references')).toHaveLength(
      1,
    );
  });

  it('pages newest first by kind, at most 100, and never repeats or drops one', async () => {
    const f = await empty();
    for (let index = 0; index < 5; index += 1)
      await f.post(
        'drafter',
        REFERENCES,
        reference({
          kind: index % 2 ? 'notice' : 'rule',
          title: `Reference ${index}`,
        }),
      );
    expect((await f.get('drafter', `${REFERENCES}?limit=101`)).status).toBe(
      400,
    );
    const titles: string[] = [];
    let cursor = '';
    do {
      const page = await f.get(
        'drafter',
        `${REFERENCES}?kind=rule&limit=2${cursor}`,
      );
      titles.push(...page.body.data.map((row: { title: string }) => row.title));
      expect(page.body.complete).toBe(page.body.next_cursor === null);
      cursor = page.body.next_cursor
        ? `&cursor=${page.body.next_cursor}`
        : 'end';
    } while (cursor !== 'end');
    expect(titles).toEqual(['Reference 4', 'Reference 2', 'Reference 0']);
  });
});

describe('FR-012 (e) a stored answer stays in the school it was given in', () => {
  it('reads out a version and a reference only to a session acting in their school', async () => {
    const f = await fixture();
    const id = await f.draft();
    const reference = f.world.prisma.rows('progression_policy_references')[0];
    const prisma = f.app.get(PrismaService);
    const acting = (who: PolicyPerson) => {
      const session = { user: { sub: who.id, tenant_id: who.tenantId } };
      attachSnapshot(session, policySnapshotFor(who));
      return {
        switchToHttp: () => ({ getRequest: () => session }),
      } as unknown as ExecutionContext;
    };
    const elsewhere = { ...f.drafter, schoolId: f.world.ids.sibling };
    for (const [view, record] of [
      [policyVersionReplay, id],
      [policyReferenceReplay, reference.id],
    ] as const) {
      const stored = { success: true, data: { id: record } };
      await expect(
        view(prisma, f.drafter.tenantId, stored, acting(f.drafter)),
      ).resolves.toBe(stored);
      await expect(
        view(prisma, f.drafter.tenantId, stored, acting(elsewhere)),
      ).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
      });
    }
  });
});
