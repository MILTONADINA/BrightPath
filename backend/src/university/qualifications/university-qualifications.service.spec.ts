import { Test } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { UniversityQualificationsService } from './university-qualifications.service';
import { UniversityQualificationDraftsService } from './university-qualification-drafts.service';
import { QualificationApproverPort } from './qualification-authority.helper';
import {
  QUALIFICATION_FAMILIES,
  assertEvidence,
  assertWindow,
  canonical,
  type FactInput,
  type PolicyInput,
} from './qualification-contract';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));
const audit = jest.mocked(writeAuditWithFact);
const now = new Date('2026-12-22T12:00:00Z');
const end = new Date('2027-12-22T12:00:00Z');
const ctx: UniversityAuthorizationContext = {
  tenantId: 'tenant-1',
  userId: 'reviewer-1',
  roleRows: [],
  organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
};
const scope = { tenant_id: ctx.tenantId, organization_id: 'school-1' };
const evidence = [
  {
    reference: 'document-1',
    version: '1',
    recorded_from: 'institution-register',
  },
];
function policyInput(): PolicyInput {
  return {
    family: 'staff_research_qualification',
    programme_id: 'programme-1',
    version: 1,
    supersedes_id: null,
    codes: ['institution-code'],
    effective_from: now,
    effective_to: end,
    reason: 'Reviewed institutional policy',
    evidence,
    intent_id: 'policy-1',
  };
}
function factInput(): FactInput {
  return {
    family: 'staff_research_qualification',
    programme_id: 'programme-1',
    subject_id: 'staff-1',
    criterion: 'institution-code',
    purpose: 'academic',
    related_person_id: null,
    version: 1,
    supersedes_id: null,
    policy_id: 'policy-id',
    declaration_id: null,
    state: 'accepted',
    effective_from: now,
    effective_to: end,
    reason: 'Evidence independently reviewed',
    evidence,
    details: {},
    intent_id: 'fact-1',
  };
}
type Row = Record<string, unknown>;
function object(value: unknown): value is Row {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => {
    const actual = row[k];
    if (object(v))
      return Object.entries(v).every(([op, bound]) => {
        if (op === 'gt') return Number(actual) > Number(bound);
        if (op === 'lte') return Number(actual) <= Number(bound);
        return false;
      });
    return actual instanceof Date && v instanceof Date
      ? actual.getTime() === v.getTime()
      : actual === v;
  });
}
function table(initial: Row[] = []) {
  const rows = [...initial];
  return {
    rows,
    findFirst: jest.fn(({ where, orderBy }: { where: Row; orderBy?: Row }) => {
      const found = rows.filter((r) => matches(r, where));
      if (orderBy) found.sort((a, b) => Number(b.version) - Number(a.version));
      return Promise.resolve(found[0] ?? null);
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { ...data, id: `row-${rows.length + 1}`, created_at: now };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}
async function harness() {
  const policies = table([
    {
      ...scope,
      ...policyInput(),
      id: 'policy-id',
      actor_id: ctx.userId,
      request: '',
      created_at: now,
    },
  ]);
  const facts = table();
  const drafts = table();
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    university_qualification_policies: policies,
    university_qualification_policy_drafts: drafts,
    university_qualification_facts: facts,
    organizations: table([
      {
        id: 'school-1',
        tenant_id: ctx.tenantId,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
    ]),
    programs: table([{ ...scope, id: 'programme-1', is_active: true }]),
    tertiary_programme_versions: table([{ ...scope, id: 'programme-1' }]),
    staff: table([
      {
        ...scope,
        id: 'staff-1',
        user_id: 'subject-1',
        deleted_at: null,
        employment_status: 'active',
      },
    ]),
    students: table([
      {
        ...scope,
        id: 'staff-1',
        profile_id: 'subject-1',
        deleted_at: null,
        current_status: 'active',
      },
      {
        ...scope,
        id: 'learner-1',
        profile_id: 'learner-person-1',
        deleted_at: null,
        current_status: 'active',
      },
    ]),
    profiles: table([
      {
        tenant_id: ctx.tenantId,
        organization_id: 'school-1',
        id: 'staff-1',
        status: 'active',
        archived_at: null,
      },
    ]),
  };
  const transaction = jest.fn(
    async (run: (db: typeof tx) => Promise<unknown>) => {
      const p = [...policies.rows],
        f = [...facts.rows],
        d = [...drafts.rows];
      try {
        return await run(tx);
      } catch (error) {
        policies.rows.splice(0, policies.rows.length, ...p);
        facts.rows.splice(0, facts.rows.length, ...f);
        drafts.rows.splice(0, drafts.rows.length, ...d);
        throw error;
      }
    },
  );
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  const module = await Test.createTestingModule({
    providers: [
      UniversityQualificationsService,
      UniversityQualificationDraftsService,
      { provide: PrismaService, useValue: { $transaction: transaction } },
      { provide: QualificationApproverPort, useValue: approvers },
    ],
  }).compile();
  const writer = module.get(UniversityQualificationDraftsService);
  /** The other person's draft of this content; returns the publication of it. */
  const drafted = async (input: PolicyInput) => {
    const draft = await writer.draftPolicy(
      { ...ctx, userId: 'author-1' },
      'school-1',
      { ...input, intent_id: `draft-of-${input.intent_id}` },
      now,
    );
    return { ...input, draft_id: draft.id };
  };
  return {
    service: module.get(UniversityQualificationsService),
    writer,
    drafted,
    drafts,
    tx,
    policies,
    facts,
    transaction,
    approvers,
  };
}

beforeEach(() => {
  audit.mockReset();
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('Q5 governed qualifications and independent attestations', () => {
  it('records a denial code without disclosing the protected subject, school or tenant', async () => {
    const h = await harness();
    h.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(
      h.service.recordFact(ctx, 'school-1', factInput(), now),
    ).rejects.toThrow();
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      JSON.stringify({
        event: 'qualification_authorization_denied',
        code: 'QUALIFICATION_NAMED_APPROVER_REQUIRED',
      }),
    );
    await expect(
      h.service.recordFact(
        { ...ctx, userId: 'subject-1' },
        'school-1',
        factInput(),
        now,
      ),
    ).rejects.toThrow();
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      JSON.stringify({
        event: 'qualification_refused',
        code: 'QUALIFICATION_SELF_APPROVAL_REFUSED',
      }),
    );
  });
  it.each(QUALIFICATION_FAMILIES)(
    '%s: institution-named approver, policy binding, response-loss replay and immutable supersession',
    async (family) => {
      const h = await harness();
      const f = { ...factInput(), family };
      h.policies.rows[0].family = family;
      if (family === 'achievement')
        f.details = {
          source_kind: 'transfer',
          source_id: 'source-1',
          source_version: 1,
          passed: true,
          grade_state: 'published',
          transfer_corrected: false,
        };
      if (family === 'prerequisite_waiver') {
        f.details = { rule_version: 1, evidence_id: 'achievement-1' };
        h.facts.rows.push({
          ...scope,
          ...factInput(),
          id: 'achievement-1',
          family: 'achievement',
          subject_id: f.subject_id,
          intent_id: 'achievement-intent-1',
        });
      }
      if (family === 'supervisor_conflict') {
        f.state = 'declared';
        f.purpose = 'examination';
        f.related_person_id = 'learner-1';
        f.details = { disclosure: 'clear', acceptance: 'accepted' };
      }
      const actor =
        family === 'supervisor_conflict'
          ? { ...ctx, userId: 'subject-1' }
          : ctx;
      const original = await h.service.recordFact(actor, 'school-1', f, now);
      expect(original.policy_id).toBe('policy-id');
      expect(await h.service.recordFact(actor, 'school-1', f, now)).toEqual(
        original,
      );
      expect(h.facts.create).toHaveBeenCalledTimes(1);
      const correction = {
        ...f,
        version: 2,
        supersedes_id: original.id,
        intent_id: 'fact-2',
        state:
          family === 'supervisor_conflict'
            ? ('clear' as const)
            : ('revoked' as const),
        declaration_id: family === 'supervisor_conflict' ? original.id : null,
      };
      const amended = await h.service.recordFact(
        ctx,
        'school-1',
        correction,
        now,
      );
      expect(amended.id).not.toBe(original.id);
      expect(h.facts.rows.find((r) => r.id === original.id)).toMatchObject({
        state: f.state,
        policy_id: 'policy-id',
      });
      expect(h.approvers.isNamedApprover).toHaveBeenCalledWith(
        'school-1',
        family,
        ctx.userId,
        ctx.tenantId,
        h.tx,
      );
      expect(audit).toHaveBeenCalledWith(
        h.tx,
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: ctx.tenantId,
            school_id: 'school-1',
            user_id: ctx.userId,
          }),
        }),
      );
      expect(h.transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'ReadCommitted',
      });
    },
  );
  it.each(QUALIFICATION_FAMILIES)(
    '%s: missing or revoked named grant refuses without a write',
    async (family) => {
      const h = await harness();
      h.approvers.isNamedApprover.mockResolvedValue(false);
      await expect(
        h.service.recordFact(ctx, 'school-1', { ...factInput(), family }, now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_NAMED_APPROVER_REQUIRED' },
      });
      expect(h.facts.create).not.toHaveBeenCalled();
    },
  );
  it('default binding denies, including administrator contexts', async () => {
    const port = new QualificationApproverPort();
    expect(
      await port.isNamedApprover(
        'school-1',
        'achievement',
        ctx.userId,
        ctx.tenantId,
      ),
    ).toBe(false);
  });
  it('nobody publishes a policy alone: publication needs a draft by someone else', async () => {
    const h = await harness();
    h.policies.rows.length = 0;
    await expect(
      h.service.publishPolicy(ctx, 'school-1', policyInput(), now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_DRAFT_REQUIRED' },
    });
    expect(h.policies.create).not.toHaveBeenCalled();
  });
  it('refuses the drafter as publisher, another content and a draft of another scope', async () => {
    const h = await harness();
    h.policies.rows.length = 0;
    const publication = await h.drafted(policyInput());
    await expect(
      h.service.publishPolicy(
        { ...ctx, userId: 'AUTHOR-1' },
        'school-1',
        publication,
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_SELF_APPROVAL_REFUSED' },
    });
    await expect(
      h.service.publishPolicy(
        ctx,
        'school-1',
        { ...publication, codes: ['another-code'] },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
    });
    await expect(
      h.service.publishPolicy(
        ctx,
        'school-1',
        { ...publication, draft_id: 'no-such-draft' },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_DRAFT_REQUIRED' },
    });
    expect(h.policies.create).not.toHaveBeenCalled();
    await expect(
      h.service.publishPolicy(ctx, 'school-1', publication, now),
    ).resolves.toMatchObject({ draft_id: publication.draft_id });
  });
  it('a draft replays by intent and rejects changed content under it', async () => {
    const h = await harness();
    h.policies.rows.length = 0;
    const author = { ...ctx, userId: 'author-1' };
    const one = await h.writer.draftPolicy(
      author,
      'school-1',
      policyInput(),
      now,
    );
    await expect(
      h.writer.draftPolicy(author, 'school-1', policyInput(), now),
    ).resolves.toEqual(one);
    await expect(
      h.writer.draftPolicy(
        author,
        'school-1',
        { ...policyInput(), reason: 'Different reason' },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
    });
    expect(h.drafts.rows).toHaveLength(1);
  });
  it('publishes a policy, keeps previous versions, replays after its effective start, and rejects changed replay', async () => {
    const h = await harness();
    h.policies.rows.length = 0;
    const input = await h.drafted(policyInput());
    const one = await h.service.publishPolicy(ctx, 'school-1', input, now);
    expect(
      await h.service.publishPolicy(
        ctx,
        'school-1',
        input,
        new Date(now.getTime() + 1),
      ),
    ).toEqual(one);
    await expect(
      h.service.publishPolicy(
        ctx,
        'school-1',
        { ...input, reason: 'Different reason' },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
    });
    const next = await h.service.publishPolicy(
      ctx,
      'school-1',
      await h.drafted({
        ...policyInput(),
        version: 2,
        supersedes_id: one.id,
        intent_id: 'policy-2',
      }),
      now,
    );
    expect(next.version).toBe(2);
    expect(h.policies.rows).toHaveLength(2);
  });
  it.each([
    { codes: [] },
    { codes: [' '] },
    { codes: ['a', 'a'] },
    { codes: Array.from({ length: 101 }, (_, i) => String(i)) },
    { effective_from: new Date(now.getTime() - 1) },
  ])('rejects invalid or retroactive policy %p', async (patch) => {
    const h = await harness();
    h.policies.rows.length = 0;
    await expect(
      h.service.publishPolicy(
        ctx,
        'school-1',
        { ...policyInput(), ...patch },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_POLICY_INVALID' },
    });
    expect(h.policies.create).not.toHaveBeenCalled();
  });
  it('rejects stale policy base and wrong supersession', async () => {
    const h = await harness();
    for (const patch of [
      { version: 3, supersedes_id: 'policy-id' },
      { version: 2, supersedes_id: null },
    ])
      await expect(
        h.service.publishPolicy(
          ctx,
          'school-1',
          { ...policyInput(), ...patch, intent_id: 'policy-stale' },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
      });
    expect(h.policies.create).not.toHaveBeenCalled();
  });
  it('refuses cross-school before any transaction and cross-tenant resources with an identical unavailable answer', async () => {
    const h = await harness();
    await expect(
      h.service.recordFact(ctx, 'school-2', factInput(), now),
    ).rejects.toThrow();
    expect(h.transaction).not.toHaveBeenCalled();
    h.tx.programs.rows[0].tenant_id = 'tenant-2';
    await expect(
      h.service.recordFact(ctx, 'school-1', factInput(), now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_RESOURCE_NOT_AVAILABLE' },
    });
    h.tx.programs.rows[0].tenant_id = ctx.tenantId;
    h.tx.organizations.rows[0].type = 'group';
    await expect(
      h.service.recordFact(ctx, 'school-1', factInput(), now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_RESOURCE_NOT_AVAILABLE' },
    });
  });
  it.each(QUALIFICATION_FAMILIES)(
    '%s: no self approval even through differing staff/student ids',
    async (family) => {
      const h = await harness();
      await expect(
        h.service.recordFact(
          {
            ...ctx,
            userId: family === 'delivery_provider' ? 'staff-1' : 'subject-1',
          },
          'school-1',
          { ...factInput(), family },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_SELF_APPROVAL_REFUSED' },
      });
      expect(h.facts.create).not.toHaveBeenCalled();
    },
  );
  it.each(QUALIFICATION_FAMILIES)(
    '%s: wrong-leaf or unidentified subject refuses',
    async (family) => {
      const h = await harness();
      h.tx.staff.rows.length = 0;
      h.tx.students.rows.length = 0;
      h.tx.profiles.rows.length = 0;
      await expect(
        h.service.recordFact(ctx, 'school-1', { ...factInput(), family }, now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_SUBJECT_NOT_AVAILABLE' },
      });
    },
  );
  it('rejects impersonated or non-conflict self declarations', async () => {
    const h = await harness();
    for (const family of [
      'supervisor_conflict',
      'staff_research_qualification',
    ] as const)
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...factInput(), family, state: 'declared' },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_NAMED_APPROVER_REQUIRED' },
      });
  });
  it('refuses missing, stale and expired policies without applying a default', async () => {
    const h = await harness();
    for (const rows of [
      [],
      [{ ...h.policies.rows[0], id: 'different-policy' }],
      [{ ...h.policies.rows[0], effective_to: now }],
    ]) {
      h.policies.rows.splice(0, h.policies.rows.length, ...rows);
      await expect(
        h.service.recordFact(ctx, 'school-1', factInput(), now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_POLICY_NOT_PUBLISHED' },
      });
    }
  });
  it('refuses unpublished codes, invalid criteria and evidence outside the policy window', async () => {
    const h = await harness();
    for (const criterion of ['', 'x'.repeat(129)])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...factInput(), criterion },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_CRITERION_INVALID' },
      });
    await expect(
      h.service.recordFact(
        ctx,
        'school-1',
        { ...factInput(), criterion: 'not-published' },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_CODE_NOT_PUBLISHED' },
    });
    for (const patch of [
      { effective_from: new Date(now.getTime() + 1) },
      { effective_to: now, effective_from: new Date(now.getTime() - 1) },
      { effective_from: new Date(now.getTime() - 1) },
      { effective_to: new Date(end.getTime() + 1) },
    ])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...factInput(), ...patch },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_EVIDENCE_NOT_CURRENT' },
      });
  });
  it('compares every retry field and rejects stale or mismatched bases', async () => {
    const h = await harness();
    const f = factInput();
    const first = await h.service.recordFact(ctx, 'school-1', f, now);
    await expect(
      h.service.recordFact(ctx, 'school-1', { ...f, reason: 'Changed' }, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
    });
    for (const patch of [
      { version: 3, supersedes_id: first.id },
      { version: 2, supersedes_id: null },
    ])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...f, ...patch, intent_id: 'fact-2' },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
      });
  });
  it('does not rewrite bound N when publishing N+1; new attestations cannot bind stale N', async () => {
    const h = await harness();
    const original = await h.service.recordFact(
      ctx,
      'school-1',
      factInput(),
      now,
    );
    await h.service.publishPolicy(
      ctx,
      'school-1',
      await h.drafted({
        ...policyInput(),
        version: 2,
        supersedes_id: 'policy-id',
        intent_id: 'policy-2',
      }),
      now,
    );
    expect(h.facts.rows[0].policy_id).toBe(original.policy_id);
    await expect(
      h.service.recordFact(
        ctx,
        'school-1',
        {
          ...factInput(),
          subject_id: 'staff-1',
          intent_id: 'fact-2',
          version: 2,
          supersedes_id: original.id,
        },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_POLICY_NOT_PUBLISHED' },
    });
  });
  it('reads unknown, declared, expired, accepted and revoked without falling back to an older clear fact', async () => {
    const h = await harness();
    const f = factInput();
    expect(await h.service.currentFact(ctx, 'school-1', f, now)).toMatchObject({
      state: 'unknown',
      fact: null,
    });
    const row = await h.service.recordFact(ctx, 'school-1', f, now);
    expect(await h.service.currentFact(ctx, 'school-1', f, now)).toMatchObject({
      state: 'accepted',
      fact: { id: row.id },
    });
    h.facts.rows[0].state = 'declared';
    expect(await h.service.currentFact(ctx, 'school-1', f, now)).toMatchObject({
      state: 'unknown',
    });
    h.facts.rows[0].state = 'clear';
    h.facts.rows[0].effective_to = now;
    expect(await h.service.currentFact(ctx, 'school-1', f, now)).toMatchObject({
      state: 'unknown',
    });
    h.facts.rows[0].effective_to = end;
    h.facts.rows[0].state = 'revoked';
    expect(await h.service.currentFact(ctx, 'school-1', f, now)).toMatchObject({
      state: 'revoked',
    });
    h.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(
      h.service.currentFact(ctx, 'school-1', f, now),
    ).rejects.toThrow();
  });
  it('audit failure rolls back a fact and policy; infrastructure uncertainty never becomes success', async () => {
    const h = await harness();
    const error = new Error('audit unavailable');
    audit.mockRejectedValue(error);
    await expect(
      h.service.recordFact(ctx, 'school-1', factInput(), now),
    ).rejects.toBe(error);
    expect(h.facts.rows).toHaveLength(0);
    h.policies.rows.length = 0;
    audit.mockResolvedValueOnce(undefined);
    const publication = await h.drafted(policyInput());
    await expect(
      h.service.publishPolicy(ctx, 'school-1', publication, now),
    ).rejects.toBe(error);
    expect(h.policies.rows).toHaveLength(0);
  });
  it.each(['P2002', 'P2034', 'P2024'])(
    'maps %s without fabricating committed outcomes',
    async (code) => {
      const h = await harness();
      h.transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('database outcome', {
          code,
          clientVersion: 'test',
        }),
      );
      if (code === 'P2024')
        await expect(
          h.service.recordFact(ctx, 'school-1', factInput(), now),
        ).rejects.toMatchObject({ code });
      else
        await expect(
          h.service.recordFact(ctx, 'school-1', factInput(), now),
        ).rejects.toMatchObject({
          response: { code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT' },
        });
    },
  );
  it('validates input, dates and source provenance without inventing values', async () => {
    const h = await harness();
    for (const patch of [
      { intent_id: '' },
      { intent_id: 'i'.repeat(129) },
      { version: 0 },
      { version: 1.5 },
      { programme_id: '' },
    ])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...factInput(), ...patch },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_INPUT_INVALID' },
      });
    expect(() => assertWindow(new Date('invalid'), end)).toThrow();
    expect(() => assertWindow(now, now)).toThrow();
    for (const [reason, rows] of [
      ['', evidence],
      ['r', []],
      ['r', [{ ...evidence[0], reference: '' }]],
      ['r', [{ ...evidence[0], version: '' }]],
      ['r', [{ ...evidence[0], recorded_from: '' }]],
    ] as const)
      expect(() => assertEvidence(reason, [...rows])).toThrow();
    expect(() =>
      assertEvidence(
        'r',
        Array.from({ length: 101 }, () => evidence[0]),
      ),
    ).toThrow();
    expect(canonical({ b: 2, a: [now, null] })).toBe(
      canonical({ a: [now, null], b: 2 }),
    );
  });
  it('conflict review requires an exact independent declaration and examiner acceptance; unknown cannot become clear', async () => {
    const h = await harness();
    h.policies.rows[0].family = 'supervisor_conflict';
    const f: FactInput = {
      ...factInput(),
      family: 'supervisor_conflict',
      purpose: 'examination',
      related_person_id: 'learner-1',
      state: 'clear',
    };
    await expect(
      h.service.recordFact(ctx, 'school-1', f, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_DECLARATION_REQUIRED' },
    });
    const declaration: FactInput = {
      ...f,
      state: 'declared',
      details: { disclosure: 'conflict', acceptance: 'refused' },
    };
    const original = await h.service.recordFact(
      { ...ctx, userId: 'subject-1' },
      'school-1',
      declaration,
      now,
    );
    const review: FactInput = {
      ...f,
      version: 2,
      supersedes_id: original.id,
      declaration_id: original.id,
      intent_id: 'review-1',
    };
    await expect(
      h.service.recordFact(ctx, 'school-1', review, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_CONFLICT_NOT_CLEARED' },
    });
    h.facts.rows[0].details = { disclosure: 'clear', acceptance: 'pending' };
    await expect(
      h.service.recordFact(ctx, 'school-1', review, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_CONFLICT_NOT_CLEARED' },
    });
    for (const details of [null, [], 'bad', { disclosure: 'conflict' }]) {
      h.facts.rows[0].details = details;
      await expect(
        h.service.recordFact(ctx, 'school-1', review, now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_CONFLICT_NOT_CLEARED' },
      });
    }
    h.facts.rows[0].details = { disclosure: 'clear', acceptance: 'accepted' };
    h.facts.rows[0].effective_to = new Date(end.getTime() - 1);
    await expect(
      h.service.recordFact(ctx, 'school-1', review, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_DECLARATION_REQUIRED' },
    });
    h.facts.rows[0].effective_to = end;
    const conflictReview = await h.service.recordFact(
      ctx,
      'school-1',
      { ...review, state: 'conflict' },
      now,
    );
    expect(conflictReview.state).toBe('conflict');
    const revoked = await h.service.recordFact(
      ctx,
      'school-1',
      {
        ...review,
        version: 3,
        supersedes_id: conflictReview.id,
        state: 'revoked',
        intent_id: 'revoke-1',
      },
      now,
    );
    expect(revoked.state).toBe('revoked');
  });
  it('supervision clearance is separate from examination, and each learner has an independent stream', async () => {
    const h = await harness();
    h.policies.rows[0].family = 'supervisor_conflict';
    const f: FactInput = {
      ...factInput(),
      family: 'supervisor_conflict',
      state: 'declared',
      purpose: 'supervision',
      related_person_id: 'learner-1',
      details: { disclosure: 'clear' },
    };
    const original = await h.service.recordFact(
      { ...ctx, userId: 'subject-1' },
      'school-1',
      f,
      now,
    );
    const review = await h.service.recordFact(
      ctx,
      'school-1',
      {
        ...f,
        state: 'clear',
        version: 2,
        supersedes_id: original.id,
        declaration_id: original.id,
        intent_id: 'review-1',
      },
      now,
    );
    expect(review.state).toBe('clear');
    expect(
      await h.service.currentFact(
        ctx,
        'school-1',
        { ...f, purpose: 'examination' },
        now,
      ),
    ).toMatchObject({ state: 'unknown' });
    h.tx.students.rows.push({ ...scope, id: 'learner-2', deleted_at: null });
    expect(
      (
        await h.service.recordFact(
          { ...ctx, userId: 'subject-1' },
          'school-1',
          { ...f, related_person_id: 'learner-2', intent_id: 'declare-2' },
          now,
        )
      ).version,
    ).toBe(1);
  });
  it('refuses malformed conflict scopes, missing target and malformed self disclosure', async () => {
    const h = await harness();
    h.policies.rows[0].family = 'supervisor_conflict';
    const f: FactInput = {
      ...factInput(),
      family: 'supervisor_conflict',
      state: 'declared',
      purpose: 'supervision',
      related_person_id: 'learner-1',
      details: { disclosure: 'clear' },
    };
    for (const patch of [
      { related_person_id: null },
      { purpose: 'academic' as const },
    ])
      await expect(
        h.service.recordFact(
          { ...ctx, userId: 'subject-1' },
          'school-1',
          { ...f, ...patch },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_CONFLICT_SCOPE_REQUIRED' },
      });
    await expect(
      h.service.recordFact(ctx, 'school-1', { ...f, state: 'accepted' }, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_CONFLICT_SCOPE_REQUIRED' },
    });
    await expect(
      h.service.recordFact(
        { ...ctx, userId: 'subject-1' },
        'school-1',
        { ...f, related_person_id: 'missing' },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_RESOURCE_NOT_AVAILABLE' },
    });
    for (const patch of [{ details: {} }, { declaration_id: 'invented' }])
      await expect(
        h.service.recordFact(
          { ...ctx, userId: 'subject-1' },
          'school-1',
          { ...f, ...patch },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_DECLARATION_REQUIRED' },
      });
  });
  it('refuses cross-purpose ordinary facts and unapproved states', async () => {
    const h = await harness();
    for (const patch of [
      { purpose: 'examination' as const },
      { related_person_id: 'learner-1' },
      { declaration_id: 'invented' },
      { state: 'clear' as const },
    ])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...factInput(), ...patch },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_FACT_STATE_INVALID' },
      });
  });
  it('achievements preserve exact source/version, unpublished and corrected transfers cannot satisfy a rule', async () => {
    const h = await harness();
    h.policies.rows[0].family = 'achievement';
    const details = {
      source_kind: 'published_result',
      source_id: 'result-1',
      source_version: 2,
      passed: true,
      grade_state: 'published',
      transfer_corrected: false,
    };
    const f: FactInput = { ...factInput(), family: 'achievement', details };
    for (const patch of [
      { source_kind: 'invented' },
      { source_id: '' },
      { source_id: 1 },
      { source_version: 0 },
      { source_version: 1.5 },
      { passed: 'true' },
      { transfer_corrected: 'false' },
      { grade_state: 'invented' },
    ])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...f, details: { ...details, ...patch } },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED' },
      });
    for (const patch of [
      { grade_state: 'unpublished' },
      { transfer_corrected: true },
    ])
      await expect(
        h.service.recordFact(
          ctx,
          'school-1',
          { ...f, details: { ...details, ...patch } },
          now,
        ),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_ACHIEVEMENT_NOT_CURRENT' },
      });
    expect(
      (
        await h.service.recordFact(
          ctx,
          'school-1',
          {
            ...f,
            state: 'rejected',
            details: { ...details, grade_state: 'unpublished' },
          },
          now,
        )
      ).state,
    ).toBe('rejected');
  });
  it('waivers require independently verified current achievement and exact rule version, not a supplied boolean', async () => {
    const h = await harness();
    h.policies.rows[0].family = 'prerequisite_waiver';
    const f: FactInput = {
      ...factInput(),
      family: 'prerequisite_waiver',
      details: { rule_version: 1, evidence_id: 'achievement-1' },
    };
    for (const details of [
      { rule_version: 0, evidence_id: 'achievement-1' },
      { rule_version: 1.5, evidence_id: 'achievement-1' },
      { rule_version: 1, evidence_id: 1 },
      {},
    ])
      await expect(
        h.service.recordFact(ctx, 'school-1', { ...f, details }, now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_WAIVER_EVIDENCE_REQUIRED' },
      });
    await expect(
      h.service.recordFact(ctx, 'school-1', f, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_WAIVER_EVIDENCE_REQUIRED' },
    });
    h.facts.rows.push({
      ...scope,
      ...factInput(),
      family: 'achievement',
      id: 'achievement-1',
      intent_id: 'achievement-intent-1',
    });
    h.facts.rows.push({
      ...scope,
      ...factInput(),
      family: 'achievement',
      version: 2,
      id: 'achievement-2',
      state: 'revoked',
      intent_id: 'achievement-intent-2',
    });
    await expect(
      h.service.recordFact(ctx, 'school-1', f, now),
    ).rejects.toMatchObject({
      response: { code: 'QUALIFICATION_WAIVER_EVIDENCE_STALE' },
    });
  });
  it('closed projections reject missing context and never forward extra scope or ORM fields', async () => {
    const h = await harness();
    const input = {
      ...factInput(),
      tenant_id: 'other-tenant',
      organization_id: 'other-school',
      actor_id: 'subject-1',
    };
    const row = await h.service.recordFact(ctx, 'school-1', input, now);
    expect(row).toMatchObject({ ...scope, actor_id: ctx.userId });
    expect(
      await h.service.currentFact(ctx, 'school-1', input, now),
    ).toMatchObject({ fact: { id: row.id } });
    for (const context of [
      { ...ctx, tenantId: '' },
      { ...ctx, userId: '' },
    ]) {
      await expect(
        h.service.recordFact(context, 'school-1', factInput(), now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_INPUT_INVALID' },
      });
      await expect(
        h.service.currentFact(context, 'school-1', factInput(), now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_INPUT_INVALID' },
      });
    }
    for (const selector of [
      { ...factInput(), subject_id: '' },
      { ...factInput(), criterion: '' },
      { ...factInput(), programme_id: '' },
    ])
      await expect(
        h.service.currentFact(ctx, 'school-1', selector, now),
      ).rejects.toMatchObject({
        response: { code: 'QUALIFICATION_INPUT_INVALID' },
      });
    h.policies.rows.length = 0;
    const policy = {
      ...policyInput(),
      tenant_id: 'other-tenant',
      organization_id: 'other-school',
    };
    expect(
      await h.service.publishPolicy(
        ctx,
        'school-1',
        await h.drafted(policy),
        now,
      ),
    ).toMatchObject(scope);
  });
});
