import { Logger } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import {
  OUTBOX_AUDIENCE_LIMIT,
  OUTBOX_AUDIENCE_TOO_LARGE,
} from '../outbox/comm-outbox-rules.helper';
import { DenyAllCommSchoolApprovers } from './comm-approver.port';
import type { CommSchoolApprovers } from './comm-approver.port';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';
import type { DraftCommAudienceDto } from './dto/comm-audience.dto';
import {
  fakePrisma,
  IDS,
  intent,
  table,
  type Row,
} from './comm-lifecycle-fake.spec-helper';

const DRAFTER = { tenantId: IDS.tenant, actorId: IDS.drafter };
const APPROVER = { tenantId: IDS.tenant, actorId: IDS.approver };
const PAST = new Date('2026-01-01T00:00:00Z');

function relationship(id: string, over: Row = {}): Row {
  return {
    id,
    tenant_id: IDS.tenant,
    purpose: 'guardian_messaging',
    state: 'established',
    effective_from: PAST,
    effective_to: null,
    learner_ref: IDS.learner,
    person_ref: IDS.guardian,
    ...over,
  };
}

async function world() {
  const rows = {
    organizations: [
      { id: IDS.school, tenant_id: IDS.tenant },
      { id: IDS.otherSchool, tenant_id: IDS.tenant },
    ] as Row[],
    user_roles: [
      {
        tenant_id: IDS.tenant,
        user_id: IDS.drafter,
        role: 'principal',
        organization_id: IDS.school,
      },
    ] as Row[],
    conversation_participants: [
      {
        tenant_id: IDS.tenant,
        conversation_id: IDS.conversation,
        user_id: IDS.drafter,
        left_at: null,
      },
    ] as Row[],
    communication_language_activations: [
      { tenant_id: IDS.tenant, language_code: 'en' },
    ] as Row[],
    comm_recipient_relationships: [
      relationship(IDS.link),
      relationship(IDS.secondLink),
    ],
    students: [
      {
        id: IDS.learner,
        tenant_id: IDS.tenant,
        organization_id: IDS.school,
        deleted_at: null,
      },
    ] as Row[],
    guardians: [{ id: IDS.guardian, tenant_id: IDS.tenant }] as Row[],
    comm_audience_drafts: [] as Row[],
    comm_audience_draft_members: [] as Row[],
    comm_dispatch_audiences: [] as Row[],
    comm_dispatch_audience_members: [] as Row[],
    audit_logs: [] as Row[],
  };
  const db: Record<string, unknown> = {
    organizations: table(rows.organizations),
    user_roles: table(rows.user_roles),
    conversation_participants: table(rows.conversation_participants),
    communication_language_activations: table(
      rows.communication_language_activations,
    ),
    comm_recipient_relationships: table(rows.comm_recipient_relationships),
    students: table(rows.students),
    guardians: table(rows.guardians),
    comm_audience_drafts: table(rows.comm_audience_drafts, 'aaaa0000'),
    comm_audience_draft_members: table(rows.comm_audience_draft_members),
    comm_dispatch_audiences: table(rows.comm_dispatch_audiences, 'bbbb0000'),
    comm_dispatch_audience_members: table(rows.comm_dispatch_audience_members),
    audit_logs: table(rows.audit_logs),
  };
  db.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => fn(db));
  const authority = { granted: true, named: new Set([IDS.approver]) };
  const grants: CommCapabilityGrantSource = {
    isGranted: async (request) =>
      authority.granted && request.organizationId === IDS.school,
  };
  const approvers: CommSchoolApprovers = {
    isNamedApprover: async (schoolId, family, personId) =>
      schoolId === IDS.school &&
      family === 'communication.audience' &&
      authority.named.has(personId),
  };
  const prisma = await fakePrisma(db);
  return {
    rows,
    prisma,
    authority,
    drafts: new CommAudienceDraftService(prisma, grants),
    publisher: new CommAudiencePublishService(prisma, approvers),
    reads: new CommAudienceReadService(prisma, grants, approvers),
    unbound: new CommAudiencePublishService(
      prisma,
      new DenyAllCommSchoolApprovers(),
    ),
  };
}

type World = Awaited<ReturnType<typeof world>>;

function draftDto(
  over: Partial<DraftCommAudienceDto> = {},
): DraftCommAudienceDto {
  return {
    intent_id: intent(1),
    organization_id: IDS.school,
    conversation_id: IDS.conversation,
    purpose: 'guardian_messaging',
    locale: 'en',
    member_relationship_ids: [IDS.link, IDS.secondLink],
    reason: 'Term notices to guardians',
    ...over,
  };
}

const publishDto = (n: number, over: Row = {}) => ({
  intent_id: intent(n),
  organization_id: IDS.school,
  reason: 'Checked the member list',
  ...over,
});

async function published(w: World, n = 1) {
  const draft = await w.drafts.draft(
    DRAFTER,
    draftDto({ intent_id: intent(n) }),
  );
  return w.publisher.publish(APPROVER, draft.id, publishDto(n + 100));
}

beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());
afterEach(() => jest.restoreAllMocks());

describe('AC2 audience draft', () => {
  it('stores one purpose, its members and the drafter, and nothing dispatchable', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    expect(draft).toMatchObject({
      version: 1,
      series_id: intent(1),
      drafted_by: IDS.drafter,
      purpose: 'guardian_messaging',
      supersedes_audience_id: null,
    });
    expect(w.rows.comm_audience_draft_members).toHaveLength(2);
    expect(w.rows.comm_dispatch_audiences).toHaveLength(0);
    expect(w.rows.audit_logs).toEqual([
      expect.objectContaining({
        user_id: IDS.drafter,
        resource_type: 'comm_audience_draft',
      }),
    ]);
  });

  it('refuses a drafter who does not hold the capability for the school', async () => {
    const w = await world();
    w.authority.granted = false;
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_CAPABILITY_NOT_GRANTED',
    );
  });

  it('admits on the school grant; a role label elsewhere changes nothing', async () => {
    const w = await world();
    w.rows.user_roles[0].organization_id = IDS.otherSchool;
    await expect(w.drafts.draft(DRAFTER, draftDto())).resolves.toMatchObject({
      organization_id: draftDto().organization_id,
    });
  });

  it('refuses a school of another tenant', async () => {
    const w = await world();
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_SCHOOL_NOT_AVAILABLE',
    );
  });

  it.each([
    ['of another tenant', 'link', { tenant_id: IDS.otherTenant }],
    ['for another purpose', 'link', { purpose: 'payer_notices' }],
    ['that was revoked', 'link', { state: 'revoked' }],
    ['not yet effective', 'link', { effective_from: new Date('2999-01-01') }],
    ['that has ended', 'link', { effective_to: PAST }],
    [
      'of a learner of another school',
      'student',
      { organization_id: IDS.otherSchool },
    ],
    [
      'of a learner of another tenant',
      'student',
      { tenant_id: IDS.otherTenant },
    ],
    ['of a withdrawn learner', 'student', { deleted_at: PAST }],
    [
      'naming no guardian of the tenant',
      'guardian',
      { tenant_id: IDS.otherTenant },
    ],
  ])('refuses a member %s with one answer', async (_label, target, change) => {
    const w = await world();
    const row = {
      link: w.rows.comm_recipient_relationships[0],
      student: w.rows.students[0],
      guardian: w.rows.guardians[0],
    }[target as 'link' | 'student' | 'guardian'];
    Object.assign(row, change);
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_AUDIENCE_MEMBER_NOT_AVAILABLE',
    );
    expect(w.rows.comm_audience_drafts).toHaveLength(0);
  });

  it.each([
    ['another tenant', { tenant_id: IDS.otherTenant }],
    ['another conversation', { conversation_id: IDS.school }],
    ['another person', { user_id: IDS.approver }],
    ['a left participant', { left_at: PAST }],
  ])('refuses a conversation seen only by %s', async (_label, change) => {
    const w = await world();
    Object.assign(w.rows.conversation_participants[0], change);
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE',
    );
  });

  it.each([
    ['another tenant', { tenant_id: IDS.otherTenant }],
    ['another language', { language_code: 'fr' }],
  ])('refuses a locale activated only for %s', async (_label, change) => {
    const w = await world();
    Object.assign(w.rows.communication_language_activations[0], change);
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_AUDIENCE_LOCALE_NOT_ACTIVATED',
    );
  });

  it('applies a replayed intent once and refuses it for another body or person', async () => {
    const w = await world();
    const first = await w.drafts.draft(DRAFTER, draftDto());
    await expect(w.drafts.draft(DRAFTER, draftDto())).resolves.toEqual(first);
    expect(w.rows.comm_audience_drafts).toHaveLength(1);
    await expect(
      w.drafts.draft(DRAFTER, draftDto({ reason: 'Another reason' })),
    ).rejects.toThrow('COMM_INTENT_REUSED');
    w.rows.user_roles.push({
      ...w.rows.user_roles[0],
      user_id: IDS.approver,
    });
    await expect(w.drafts.draft(APPROVER, draftDto())).rejects.toThrow(
      'COMM_INTENT_REUSED',
    );
  });
});

describe('AC2 audience publication', () => {
  it('writes the sender-bound definition and its members once', async () => {
    const w = await world();
    const audience = await published(w);
    expect(audience).toMatchObject({
      sender_principal_id: IDS.drafter,
      published_by: IDS.approver,
      version: 1,
      in_force: true,
    });
    expect(w.rows.comm_dispatch_audience_members).toHaveLength(2);
    expect(w.rows.audit_logs[1]).toMatchObject({
      user_id: IDS.approver,
      resource_type: 'comm_audience',
    });
  });

  it('refuses the publish step only, with the invite code, when nobody is named', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    await expect(
      w.unbound.publish(APPROVER, draft.id, publishDto(2)),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    await expect(
      w.publisher.publish(DRAFTER, draft.id, publishDto(3)),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    expect(w.rows.comm_dispatch_audiences).toHaveLength(0);
  });

  it('refuses the drafter even when the school named them', async () => {
    const w = await world();
    w.authority.named.add(IDS.drafter);
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    await expect(
      w.publisher.publish(DRAFTER, draft.id, publishDto(2)),
    ).rejects.toThrow('COMM_SELF_APPROVAL_REFUSED');
    expect(w.rows.comm_dispatch_audiences).toHaveLength(0);
  });

  it('refuses when the approver source fails', async () => {
    const w = await world();
    const failing = new CommAudiencePublishService(w.prisma, {
      isNamedApprover: () => Promise.reject(new Error('down')),
    });
    await expect(
      failing.publish(APPROVER, intent(9), publishDto(2)),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
  });

  it.each([
    ['another tenant', { tenant_id: IDS.otherTenant }],
    ['another school', { organization_id: IDS.otherSchool }],
  ])('does not publish a draft of %s', async (_label, change) => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    Object.assign(w.rows.comm_audience_drafts[0], change);
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(2)),
    ).rejects.toThrow('COMM_AUDIENCE_DRAFT_NOT_FOUND');
  });

  it('checks the members again at publication', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    w.rows.comm_recipient_relationships[0].state = 'revoked';
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(2)),
    ).rejects.toThrow('COMM_AUDIENCE_MEMBER_NOT_AVAILABLE');
    expect(w.rows.comm_dispatch_audiences).toHaveLength(0);
  });

  it.each([
    ['another tenant', { tenant_id: IDS.otherTenant }],
    ['another school', { organization_id: IDS.otherSchool }],
  ])('takes no draft member row of %s', async (_label, scope) => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    w.rows.comm_audience_draft_members.push({
      ...scope,
      tenant_id: IDS.tenant,
      organization_id: IDS.school,
      ...scope,
      draft_id: draft.id,
      recipient_relationship_id: 'foreign',
    });
    await w.publisher.publish(APPROVER, draft.id, publishDto(2));
    expect(w.rows.comm_dispatch_audience_members).toHaveLength(2);
  });

  /** Rows stored past the route's own bound, as only a direct write could. */
  async function draftHolding(w: World, members: number) {
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    for (let n = 2; n < members; n += 1) {
      const link = `link-${n}`;
      w.rows.comm_recipient_relationships.push(relationship(link));
      w.rows.comm_audience_draft_members.push({
        tenant_id: IDS.tenant,
        organization_id: IDS.school,
        draft_id: draft.id,
        recipient_relationship_id: link,
      });
    }
    return draft;
  }

  it('publishes every member of a draft at the audience limit', async () => {
    const w = await world();
    const draft = await draftHolding(w, OUTBOX_AUDIENCE_LIMIT);
    await w.publisher.publish(APPROVER, draft.id, publishDto(2));
    expect(w.rows.comm_dispatch_audience_members).toHaveLength(500);
    expect(w.rows.audit_logs.at(-1)).toMatchObject({
      changes: { member_count: 500 },
    });
  });

  it('refuses a draft over the limit instead of publishing part of it', async () => {
    const w = await world();
    const draft = await draftHolding(w, OUTBOX_AUDIENCE_LIMIT + 1);
    const audits = w.rows.audit_logs.length;
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(2)),
    ).rejects.toMatchObject({
      status: 422,
      response: {
        code: ErrorCode.COMMUNICATION_AUDIENCE_TOO_LARGE,
        message: OUTBOX_AUDIENCE_TOO_LARGE,
      },
    });
    expect(w.rows.comm_dispatch_audiences).toHaveLength(0);
    expect(w.rows.comm_dispatch_audience_members).toHaveLength(0);
    expect(w.rows.audit_logs).toHaveLength(audits);
  });

  it('publishes a draft once, replaying the same intent', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    const first = await w.publisher.publish(APPROVER, draft.id, publishDto(2));
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(2)),
    ).resolves.toEqual(first);
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(3)),
    ).rejects.toThrow('COMM_AUDIENCE_ALREADY_PUBLISHED');
    await expect(
      w.publisher.publish(
        APPROVER,
        draft.id,
        publishDto(2, { reason: 'Different' }),
      ),
    ).rejects.toThrow('COMM_INTENT_REUSED');
    expect(w.rows.comm_dispatch_audiences).toHaveLength(1);
  });

  it('supersedes with the next version of the same series and only from the version in force', async () => {
    const w = await world();
    const first = await published(w);
    const next = draftDto({
      intent_id: intent(2),
      supersedes_audience_id: first.id,
      member_relationship_ids: [IDS.link],
    });
    const draft = await w.drafts.draft(DRAFTER, next);
    expect(draft).toMatchObject({ series_id: first.series_id, version: 2 });
    const stale = await w.drafts.draft(DRAFTER, {
      ...next,
      intent_id: intent(3),
    });
    expect(stale.version).toBe(3);
    const second = await w.publisher.publish(APPROVER, draft.id, publishDto(4));
    expect(second).toMatchObject({
      version: 2,
      supersedes_audience_id: first.id,
    });
    await expect(
      w.publisher.publish(APPROVER, stale.id, publishDto(5)),
    ).rejects.toThrow('COMM_AUDIENCE_NOT_IN_FORCE');
    await expect(
      w.drafts.draft(DRAFTER, { ...next, intent_id: intent(6) }),
    ).rejects.toThrow('COMM_AUDIENCE_NOT_IN_FORCE');
    const listed = await w.reads.listPublished(DRAFTER, {
      organization_id: IDS.school,
    });
    expect(listed.items.map((a) => [a.version, a.in_force])).toEqual([
      [2, true],
      [1, false],
    ]);
  });

  it.each([
    ['another tenant', { tenant_id: IDS.otherTenant }],
    ['another school', { organization_id: IDS.otherSchool }],
    ['another purpose', { purpose: 'payer_notices' }],
    ['that was never published', { published_by: null }],
  ])('does not supersede an audience of %s', async (_label, change) => {
    const w = await world();
    const first = await published(w);
    Object.assign(w.rows.comm_dispatch_audiences[0], change);
    await expect(
      w.drafts.draft(
        DRAFTER,
        draftDto({ intent_id: intent(2), supersedes_audience_id: first.id }),
      ),
    ).rejects.toThrow('COMM_AUDIENCE_NOT_IN_FORCE');
  });
});

describe('AC5 and AC6 audience reads', () => {
  it('pages drafts, published versions and members of this school only', async () => {
    const w = await world();
    const audience = await published(w);
    const foreign = (rows: Row[]) =>
      rows.push(
        { ...rows[0], id: 'x1', tenant_id: IDS.otherTenant },
        { ...rows[0], id: 'x2', organization_id: IDS.otherSchool },
      );
    foreign(w.rows.comm_audience_drafts);
    foreign(w.rows.comm_dispatch_audiences);
    foreign(w.rows.comm_audience_draft_members);
    const query = { organization_id: IDS.school, limit: 1 };
    const drafts = await w.reads.listDrafts(DRAFTER, query);
    expect(drafts).toMatchObject({ total: 1, limit: 1, next_cursor: null });
    expect(drafts.items).toHaveLength(1);
    await expect(
      w.reads.listPublished(APPROVER, { organization_id: IDS.school }),
    ).resolves.toMatchObject({ total: 1, limit: 25 });
    const first = await w.reads.listDraftMembers(
      APPROVER,
      audience.draft_id as string,
      query,
    );
    const members = await w.reads.listDraftMembers(
      APPROVER,
      audience.draft_id as string,
      { ...query, cursor: first.next_cursor as string },
    );
    expect(members).toMatchObject({ total: 2, next_cursor: null });
    expect(members.items.map((m) => m.recipient_relationship_id)).toEqual([
      IDS.secondLink,
    ]);
  });

  it('never counts a successor of another school as superseding', async () => {
    const w = await world();
    const audience = await published(w);
    w.rows.comm_dispatch_audiences.push(
      {
        id: 'x1',
        tenant_id: IDS.otherTenant,
        organization_id: IDS.school,
        supersedes_audience_id: audience.id,
      },
      {
        id: 'x2',
        tenant_id: IDS.tenant,
        organization_id: IDS.otherSchool,
        supersedes_audience_id: audience.id,
      },
    );
    const listed = await w.reads.listPublished(DRAFTER, {
      organization_id: IDS.school,
    });
    expect(listed.items[0].in_force).toBe(true);
  });

  it('refuses a reader who is neither an author nor a named approver', async () => {
    const w = await world();
    w.authority.granted = false;
    await expect(
      w.reads.listDrafts(DRAFTER, { organization_id: IDS.school }),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    await expect(
      w.reads.listDraftMembers(APPROVER, intent(5), {
        organization_id: IDS.school,
      }),
    ).rejects.toThrow('COMM_AUDIENCE_DRAFT_NOT_FOUND');
  });
});

/**
 * Feature 53 FR-004: `organization_id` of the draft, publish and list requests
 * is a school selector, never authority. It is checked against the principal.
 */
describe('FR-004 the audience school named in a request is checked', () => {
  const sibling = { organization_id: IDS.otherSchool };

  it('draft: refuses another tenant school and a sibling school, writing nothing', async () => {
    const w = await world();
    w.rows.user_roles[0].organization_id = null;
    await expect(w.drafts.draft(DRAFTER, draftDto(sibling))).rejects.toThrow(
      'COMM_CAPABILITY_NOT_GRANTED',
    );
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_SCHOOL_NOT_AVAILABLE',
    );
    expect(w.rows.comm_audience_drafts).toHaveLength(0);
  });

  it('publish: refuses another tenant school and a sibling school, writing nothing', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(2, sibling)),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(
      w.publisher.publish(APPROVER, draft.id, publishDto(3)),
    ).rejects.toThrow('COMM_SCHOOL_NOT_AVAILABLE');
    expect(w.rows.comm_dispatch_audiences).toHaveLength(0);
  });

  it('lists: refuses another tenant school and a sibling school', async () => {
    const w = await world();
    for (const list of [
      () => w.reads.listDrafts(APPROVER, sibling),
      () => w.reads.listPublished(APPROVER, sibling),
    ]) {
      await expect(list()).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    }
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(
      w.reads.listDrafts(APPROVER, { organization_id: IDS.school }),
    ).rejects.toThrow('COMM_SCHOOL_NOT_AVAILABLE');
  });
});
