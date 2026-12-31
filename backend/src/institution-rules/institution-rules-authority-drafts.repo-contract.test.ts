/**
 * J160 (feature 91 J160-AUTHORITY-DATA, J160-INVALIDATION-CHOICES;
 * INV-AUTHZ-600): from an operator-provisioned, empty school to a published
 * competency rule, through AppModule with every global guard over the replayed
 * migration chain and a real PrismaService. The people come from the product's
 * provisioning, invitation and acceptance and hold grants only; capabilities
 * and approver names are written by the product's own writers. Replaced: the
 * credential intake (SupabaseGuard), the search engine and the provider's
 * second-factor ceremony (its stored rows are written directly).
 *
 * Seeded because no product route on this chain writes them: the TVET
 * programme, and (J059's writers, not built here) the unit version, attempt,
 * component outcome and award that the invalidation reads are asked about.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { ApproverGrantsLifecycle } from '../approver-grants/approver-grants-lifecycle.helper';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
} from '../auth/role-grants/testing/provisioned-owner.spec-helper';
import { startWholeChain } from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { grantCapability } from '../school-capability-grants/school-capability-grants.lifecycle.helper';
import { SearchService } from '../search/search.service';
import { tvetRuleDefinition } from '../tvet/competency/tvet-competency-prisma-mock.spec-helper';

jest.setTimeout(300_000);

const ORIGIN = 'https://portal.brightpath.example';
const env = {
  NODE_ENV: 'test',
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
  FRONTEND_URL: ORIGIN,
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'x'.repeat(40).repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
};
const DAY = 86_400_000;
const saved = { ...process.env };

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let tenantId = '';
let school = '';
let otherSchool = '';
let admin = '';
let drafter = '';
let publisher = '';
let programmeId = '';

interface Caller {
  sub: string;
  sessionId: string;
  actorSub?: string;
}
let caller: Caller = { sub: '', sessionId: '' };
const elevated = new Map<string, string>();

/** The person's session after a second factor (or a plain one). */
function as(person: string, secondFactor = true): void {
  caller = {
    sub: person,
    sessionId: secondFactor ? elevated.get(person)! : randomUUID(),
  };
}

async function stepUp(person: string): Promise<void> {
  const session = randomUUID();
  await prisma.$executeRaw`INSERT INTO public.bff_session_principals (user_id, epoch)
    VALUES (${person}::uuid, 0) ON CONFLICT DO NOTHING`;
  await prisma.$executeRaw`INSERT INTO public.auth_mfa_elevations
    (subject_user_id, provider_session_id, factor_id, principal_epoch)
    SELECT user_id, ${session}, ${randomUUID()}, epoch
      FROM public.bff_session_principals WHERE user_id = ${person}::uuid`;
  elevated.set(person, session);
}

const http = () => request(app.getHttpServer());
const post = (path: string, body: object, key: string = randomUUID()) =>
  http()
    .post(`/api/v1/${path}`)
    .set('Idempotency-Key', key)
    .send(body as Record<string, unknown>);
const get = (path: string) => http().get(`/api/v1/${path}`);
const data = <T = Record<string, unknown>>(body: unknown): T => {
  const value = body as { data?: unknown };
  return (value.data ?? value) as T;
};
const answer = (res: request.Response) => [
  res.status,
  (res.body as { error?: { code?: string }; code?: string }).error?.code ??
    (res.body as { code?: string }).code,
];

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startWholeChain();
  prisma = db.prisma;
  const world = await provisioningWorld(prisma);
  const tenant = await provision(
    world,
    `owner-${randomUUID()}@fixture.example`,
  );
  tenantId = tenant.tenantId;
  school = tenant.organizationId;
  otherSchool = (
    await provision(world, `owner-${randomUUID()}@fixture.example`)
  ).organizationId;
  const join = async () => {
    const email = `staff-${randomUUID()}@fixture.example`;
    return accept(world, await platformInvite(world, tenant, email), email);
  };
  admin = await join();
  drafter = await join();
  publisher = await join();
  await grants();
  // After the grants: a grant change ends the person's sessions.
  for (const person of [admin, drafter, publisher]) await stepUp(person);
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    // One test sends more writes in a minute than one person would.
    .overrideProvider(ThrottlerStorage)
    .useValue({
      increment: () =>
        Promise.resolve({
          totalHits: 1,
          timeToExpire: 60,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      // As the strategy does: name the principal, then take the snapshot.
      async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
          tenant_id: tenantId,
        };
        await requestAuthorizationSnapshot(prisma, req, {
          subjectId: caller.sub,
          sessionId: caller.sessionId,
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

/** The administrator gives the capabilities and names the two approvers. */
async function grants(): Promise<void> {
  const session = randomUUID();
  const factor = randomUUID();
  await prisma.session_elevations.create({
    data: {
      tenant_id: tenantId,
      user_id: admin,
      session_id: session,
      purpose: 'ROLE_GRANT',
      factor_id: factor,
      factor_version: 1,
      session_generation: 1,
      method: 'PASSWORD_TOTP',
      granted_at: new Date(),
      expires_at: new Date(Date.now() + 600_000),
    },
  });
  const actor = {
    tenantId,
    principalId: admin,
    impersonated: false,
    mfaVerified: true,
  };
  const capabilities = [
    'tvet.regulator_authority.read',
    'tvet.regulator_authority.version',
    'tvet.accreditor_vocabulary.read',
    'tvet.accreditor_vocabulary.version',
    'tvet.certification_rule.read',
    'tvet.certification_rule.version',
  ];
  for (const personId of [drafter, publisher])
    for (const capability of capabilities)
      await grantCapability(prisma, actor, {
        organizationId: school,
        sessionId: session,
        capability,
        personId,
        intentId: randomUUID(),
        effectiveTo: new Date(Date.now() + 30 * DAY),
        reason: 'appointed by the head of school',
      });
  for (const personId of [drafter, publisher])
    for (const family of [
      'tvet.competency_rules',
      'tvet.evidence_invalidation',
    ])
      await new ApproverGrantsLifecycle(prisma).issue(actor, {
        organizationId: school,
        family,
        personId,
        intentId: randomUUID(),
        effectiveTo: new Date(Date.now() + 30 * DAY),
        reason: 'names the approver of this record',
      });
}

const regulatorId = randomUUID();
const accreditorId = randomUUID();
let regulatorVersion = '';
let vocabularyVersion = '';
let ruleVersion = '';

const regulatorDraft = () => ({
  organization_id: school,
  intent_id: randomUUID(),
  base_version_no: 0,
  regulator_name: 'Training authority',
  jurisdiction_country: 'KE',
  effective_from: '2026-01-01',
  source_document_ref: 'Gazette notice 12',
  source_document_date: '2025-11-30',
});

async function publish(
  family: 'regulator-authority' | 'accreditor-vocabulary',
  path: string,
  body: object,
) {
  as(drafter);
  // The keys the portal sends: the intent for a draft, the draft id to publish.
  const drafted = await post(
    path,
    body,
    (body as { intent_id: string }).intent_id,
  );
  expect(drafted.status).toBe(201);
  const draft = data<{ id: string; draft_digest: string }>(drafted.body);
  const publication = {
    organization_id: school,
    draft_digest: draft.draft_digest,
  };
  const route = `tvet/${family}-drafts/${draft.id}/publications`;
  expect(answer(await post(route, publication))).toEqual([
    403,
    'OPERATION.NOT_PERMITTED',
  ]); // own draft
  as(publisher);
  const pending = await get(`tvet/${family}-drafts?organization_id=${school}`);
  expect(
    data<{ items: { id: string }[] }>(pending.body).items.find(
      (row) => row.id === draft.id,
    ),
  ).toMatchObject({
    authored_by_caller: false,
    current: true,
    source_document_date: '2025-11-30',
  });
  expect(
    answer(await post(route, { ...publication, draft_digest: '0'.repeat(64) })),
  ).toEqual([409, 'INSTITUTION.RULE_VERSION.CONFLICT']);
  const published = await post(route, publication, draft.id);
  expect(published.status).toBe(201);
  const version = data<{ version_id: string; version_no: number }>(
    published.body,
  );
  expect(version.version_no).toBe(1);
  expect(data((await post(route, publication)).body)).toMatchObject({
    version_id: version.version_id,
    replayed: true,
  });
  const after = await get(`tvet/${family}-drafts?organization_id=${school}`);
  expect(
    data<{ items: { id: string }[] }>(after.body).items.map((row) => row.id),
  ).not.toContain(draft.id);
  return version.version_id;
}

describe('J160 from an empty school to a published competency rule', () => {
  it('refuses the draft without the second factor, then does it once', async () => {
    const body = { ...regulatorDraft(), intent_id: randomUUID() };
    const key = randomUUID();
    const path = `tvet/regulators/${randomUUID()}/authority-drafts`;
    const rows = () => prisma.tvet_authority_version_drafts.count();
    as(drafter, false);
    expect(answer(await post(path, body, key))).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    expect(await rows()).toBe(0);
    as(drafter);
    expect((await post(path, body, key)).status).toBe(201);
    // Sent again, the same intent answers the draft already written.
    expect((await post(path, body)).status).toBe(201);
    expect(await rows()).toBe(1);
  });

  it('refuses a person without the grant, another school and support', async () => {
    const path = `tvet/regulators/${regulatorId}/authority-drafts`;
    as(admin);
    expect(answer(await post(path, regulatorDraft()))).toEqual([
      403,
      'INSTITUTION.RULES_CAPABILITY.REQUIRED',
    ]);
    as(drafter);
    expect(
      answer(
        await post(path, {
          ...regulatorDraft(),
          organization_id: otherSchool,
        }),
      ),
    ).toEqual([404, 'NOT_FOUND']);
    as(drafter);
    caller.actorSub = admin;
    expect(answer(await post(path, regulatorDraft()))).toEqual([
      403,
      'INSTITUTION.RULES_CAPABILITY.REQUIRED',
    ]);
  });

  it('refuses the single-person version write', async () => {
    as(drafter);
    const body: Record<string, unknown> = { ...regulatorDraft() };
    delete body.source_document_date;
    expect(
      answer(
        await post(`tvet/regulators/${regulatorId}/authority-versions`, body),
      ),
    ).toEqual([403, 'OPERATION.NOT_PERMITTED']);
    expect(await prisma.regulator_authority_versions.count()).toBe(0);
  });

  it('publishes the regulator and vocabulary versions through two people', async () => {
    regulatorVersion = await publish(
      'regulator-authority',
      `tvet/regulators/${regulatorId}/authority-drafts`,
      regulatorDraft(),
    );
    vocabularyVersion = await publish(
      'accreditor-vocabulary',
      `tvet/accreditors/${accreditorId}/vocabulary-drafts`,
      {
        organization_id: school,
        intent_id: randomUUID(),
        base_version_no: 0,
        accreditor_name: 'Accreditor',
        source_document_ref: 'Scheme 3',
        source_document_date: '2025-11-30',
        competencies: [{ code: 'W1', title: 'Welding', status: 'active' }],
        result_terms: [
          { term: 'C', label: 'Competent' },
          { term: 'NYC', label: 'Not yet competent' },
        ],
      },
    );
    const stored = await prisma.regulator_authority_versions.findFirstOrThrow({
      where: { id: regulatorVersion },
    });
    expect(stored.created_by).toBe(drafter);
    expect(stored.source_document_date?.toISOString().slice(0, 10)).toBe(
      '2025-11-30',
    );
    as(publisher);
    const listed = await get(
      `tvet/regulator-authority-versions?organization_id=${school}`,
    );
    expect(data(listed.body)).toMatchObject({
      items: [{ id: regulatorVersion, source_document_date: '2025-11-30' }],
      next_cursor: null,
      pagination: 'LIVE_KEYSET',
    });
  });

  it('two drafts on one base: the second is shown stale and cannot publish', async () => {
    as(drafter);
    const path = `tvet/regulators/${randomUUID()}/authority-drafts`;
    const ids: { id: string; draft_digest: string }[] = [];
    for (let i = 0; i < 2; i += 1) {
      const drafted = await post(path, regulatorDraft());
      expect(drafted.status).toBe(201);
      ids.push(data<{ id: string; draft_digest: string }>(drafted.body));
    }
    const publishing = (draft: { id: string; draft_digest: string }) =>
      post(`tvet/regulator-authority-drafts/${draft.id}/publications`, {
        organization_id: school,
        draft_digest: draft.draft_digest,
      });
    as(publisher);
    expect((await publishing(ids[0])).status).toBe(201);
    const pending = await get(
      `tvet/regulator-authority-drafts?organization_id=${school}`,
    );
    const items = data<{ items: { id: string; current: boolean }[] }>(
      pending.body,
    ).items;
    expect(items.find((row) => row.id === ids[1].id)?.current).toBe(false);
    expect(answer(await publishing(ids[1]))).toEqual([
      409,
      'INSTITUTION.RULE_VERSION.CONFLICT',
    ]);
  });

  it('publishes a competency rule over them, drafted and reviewed', async () => {
    const programme = await prisma.programs.create({
      data: {
        tenant_id: tenantId,
        organization_id: school,
        program_name: 'Welding',
        program_code: 'WLD',
        duration_years: 1,
        program_type: 'certificate',
      },
    });
    programmeId = programme.id;
    // Drafting a competency rule asks for the drafter's staff record.
    await prisma.staff.create({
      data: {
        tenant_id: tenantId,
        organization_id: school,
        user_id: drafter,
        staff_number: 'E-1',
        employee_type: 'teaching',
        designation: 'Assessor',
        gender: 'female',
        phone: 'x'.repeat(10),
      },
    });
    as(drafter);
    const certification = await post(
      `tvet/programmes/${programmeId}/certification-rule-versions`,
      {
        organization_id: school,
        intent_id: randomUUID(),
        base_version_no: 0,
        source_document_ref: 'Scheme 3, part 2',
        regulator_authority_version_id: regulatorVersion,
        accreditor_vocabulary_version_id: vocabularyVersion,
        composition_rule: {
          operator: 'all_of',
          components: [{ evidence: 'practical', satisfying_terms: ['C'] }],
          award_term: 'C',
          not_awarded_term: 'NYC',
        },
      },
    );
    expect(certification.status).toBe(201);
    const choices = await get(
      `tvet/competency-rule-choices?organization_id=${school}&programme_id=${programmeId}`,
    );
    expect(data(choices.body)).toMatchObject({
      programmes: [{ id: programmeId }],
    });
    const decision = () => ({
      intent_id: randomUUID(),
      organization_id: school,
      reason: 'adopt the scheme',
      evidence_ref: 'minute 4',
    });
    const drafted = await post('tvet/competency-rule-requests', {
      ...decision(),
      effective_from: new Date(Date.now() - DAY).toISOString(),
      programme_id: programmeId,
      rule_key: 'welding',
      base_version: 0,
      certification_rule_version_id: data<{ id: string }>(certification.body)
        .id,
      accreditor_ref: 'Scheme 3',
      mapping_evidence_ref: 'mapping 1',
      definition: tvetRuleDefinition(),
    });
    expect(drafted.status).toBe(201);
    const requestId = data<{ id: string }>(drafted.body).id;
    as(publisher);
    const listed = await get(
      `tvet/competency-rule-requests?organization_id=${school}`,
    );
    expect(data<{ data: unknown[] }>(listed.body).data).toMatchObject([
      {
        id: requestId,
        subject: {
          programme: 'Welding',
          certification_version: 'Version 1: Scheme 3, part 2',
        },
      },
    ]);
    const reviewed = await post(
      `tvet/competency-rule-requests/${requestId}/review`,
      { ...decision(), decision: 'approve' },
    );
    expect(reviewed.status).toBe(200);
    const published = await prisma.competency_rule_versions.findMany({
      where: { tenant_id: tenantId, rule_key: 'welding' },
    });
    expect(published).toHaveLength(1);
    ruleVersion = published[0].id;
  });

  it('J160-INVALIDATION-CHOICES: offers the assessor their outcome, and the reviewer sees what it voids', async () => {
    const scope = { tenant_id: tenantId, organization_id: school };
    const hex = 'a'.repeat(64);
    const assessor = await prisma.staff.findFirstOrThrow({
      where: { ...scope, user_id: drafter },
    });
    const student = await prisma.students.create({
      data: {
        ...scope,
        first_name: 'Lee',
        last_name: 'Ray',
        admission_number: 'A-1',
        date_of_birth: new Date('2005-01-01'),
        gender: 'female',
      },
    });
    const unit = await prisma.competency_unit_versions.create({
      data: {
        ...scope,
        unit_key: 'u1',
        version_no: 1,
        state: 'published',
        learning_outcomes: [],
        required_evidence: [],
        components: ['theory'],
        provenance: {},
        rule_version_id: ruleVersion,
        created_by: drafter,
        intent_id: randomUUID(),
        request_digest: hex,
      },
    });
    const attempt = await prisma.competency_attempts.create({
      data: {
        ...scope,
        student_id: student.id,
        unit_version_id: unit.id,
        rule_version_id: ruleVersion,
        attempt_no: 1,
        policy_snapshot: {},
        appeal_state: 'none',
        opened_by: drafter,
        intent_id: randomUUID(),
        request_digest: hex,
      },
    });
    const outcome = await prisma.competency_component_outcomes.create({
      data: {
        ...scope,
        attempt_id: attempt.id,
        student_id: student.id,
        unit_version_id: unit.id,
        rule_version_id: ruleVersion,
        component_key: 'theory',
        value: 'C',
        assessor_staff_id: assessor.id,
        evidence_form: 'written',
        evidence_refs: [],
        intent_id: randomUUID(),
        request_digest: hex,
      },
    });
    await prisma.competency_award_decisions.create({
      data: {
        ...scope,
        student_id: student.id,
        program_id: programmeId,
        rule_version_id: ruleVersion,
        decision: 'award',
        evidence_set: [outcome.id],
        reason: 'all units',
        decided_by: publisher,
        intent_id: randomUUID(),
        request_digest: hex,
      },
    });
    const choices = () =>
      get(
        `tvet/outcome-invalidation-choices?organization_id=${school}&student_id=${student.id}`,
      );
    as(publisher);
    expect(data((await choices()).body)).toMatchObject({ outcomes: [] });
    as(drafter);
    expect(data((await choices()).body)).toMatchObject({
      outcomes: [{ id: outcome.id }],
    });
    const filed = await post('tvet/outcome-invalidation-requests', {
      intent_id: randomUUID(),
      organization_id: school,
      reason: 'wrong paper',
      evidence_ref: 'note 2',
      effective_from: new Date(Date.now() - 1000).toISOString(),
      outcome_id: outcome.id,
      expected_rule_version_id: ruleVersion,
    });
    expect(filed.status).toBe(201);
    as(publisher);
    const voided = await get(
      `tvet/outcome-invalidation-requests/${data<{ id: string }>(filed.body).id}/voided-results?organization_id=${school}`,
    );
    expect(voided.status).toBe(200);
    expect(data(voided.body)).toMatchObject({
      total: 2,
      data: [
        { id: outcome.id, kind: 'component_outcome', result: 'C' },
        { kind: 'award_decision', name: 'Welding', result: 'award' },
      ],
    });
  });
});
