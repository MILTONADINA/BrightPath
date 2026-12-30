import { Logger } from '@nestjs/common';
import { DenyAllCommSchoolApprovers } from '../audiences/comm-approver.port';
import type { CommSchoolApprovers } from '../audiences/comm-approver.port';
import {
  fakePrisma,
  IDS,
  intent,
  table,
  type Row,
} from '../audiences/comm-lifecycle-fake.spec-helper';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import {
  checkQuietHours,
  QUIET_HOURS_POLICY_NOT_SIGNED,
} from '../cross-cutting/comm-quiet-hours.helper';
import { CommQuietHoursDraftService } from './comm-quiet-hours-draft.service';
import { CommQuietHoursSignService } from './comm-quiet-hours-sign.service';
import { CommQuietHoursReadService } from './comm-quiet-hours-read.service';
import type { DraftCommQuietHoursDto } from './dto/comm-quiet-hours-policy.dto';

const DRAFTER = { tenantId: IDS.tenant, actorId: IDS.drafter };
const APPROVER = { tenantId: IDS.tenant, actorId: IDS.approver };
const NOW = new Date('2026-12-22T10:00:00Z');

async function world() {
  const rows = {
    organizations: [
      { id: IDS.school, tenant_id: IDS.tenant },
      { id: IDS.otherSchool, tenant_id: IDS.tenant },
    ] as Row[],
    comm_quiet_hours_policy_drafts: [] as Row[],
    comm_quiet_hours_policies: [] as Row[],
    audit_logs: [] as Row[],
  };
  const db: Record<string, unknown> = {
    organizations: table(rows.organizations),
    comm_quiet_hours_policy_drafts: table(
      rows.comm_quiet_hours_policy_drafts,
      'cccc0000',
    ),
    comm_quiet_hours_policies: table(
      rows.comm_quiet_hours_policies,
      'dddd0000',
    ),
    audit_logs: table(rows.audit_logs),
  };
  db.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(db));
  const authority = { granted: true, named: new Set([IDS.approver]) };
  const grants: CommCapabilityGrantSource = {
    isGranted: (request) =>
      Promise.resolve(
        authority.granted && request.organizationId === IDS.school,
      ),
  };
  const approvers: CommSchoolApprovers = {
    isNamedApprover: (schoolId, family, personId) =>
      Promise.resolve(
        schoolId === IDS.school &&
          family === 'communication.quiet_hours' &&
          authority.named.has(personId),
      ),
  };
  const prisma = await fakePrisma(db);
  return {
    rows,
    authority,
    prisma,
    drafts: new CommQuietHoursDraftService(prisma, grants),
    signer: new CommQuietHoursSignService(prisma, approvers),
    reads: new CommQuietHoursReadService(prisma, grants, approvers),
    unbound: new CommQuietHoursSignService(
      prisma,
      new DenyAllCommSchoolApprovers(),
    ),
  };
}

type World = Awaited<ReturnType<typeof world>>;

function draftDto(
  over: Partial<DraftCommQuietHoursDto> = {},
): DraftCommQuietHoursDto {
  return {
    intent_id: intent(1),
    organization_id: IDS.school,
    channel: 'sms',
    window_kind: 'daily',
    start_minute: 1200,
    end_minute: 360,
    timezone: 'Africa/Nairobi',
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'School evening rule',
    ...over,
  };
}

const signDto = (n: number, over: Row = {}) => ({
  intent_id: intent(n),
  organization_id: IDS.school,
  reason: 'Approved by the head',
  ...over,
});

const worker = (w: World) =>
  checkQuietHours(
    w.prisma,
    { tenant_id: IDS.tenant, organization_id: IDS.school },
    'sms',
    NOW,
  );

const NOT_SIGNED = { kind: 'suppress', reason: QUIET_HOURS_POLICY_NOT_SIGNED };

beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());
afterEach(() => jest.restoreAllMocks());

describe('AC3 quiet-hours draft', () => {
  it('stores the school values and leaves the worker suppressing', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    expect(draft).toMatchObject({
      version: 1,
      drafted_by: IDS.drafter,
      start_minute: 1200,
      end_minute: 360,
      effective_to: null,
    });
    expect(w.rows.comm_quiet_hours_policies).toHaveLength(0);
    expect(w.rows.audit_logs[0]).toMatchObject({
      resource_type: 'comm_quiet_hours_draft',
      status: 'success',
    });
    await expect(worker(w)).resolves.toEqual(NOT_SIGNED);
  });

  it('refuses a drafter without the capability for the school', async () => {
    const w = await world();
    w.authority.granted = false;
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_CAPABILITY_NOT_GRANTED',
    );
  });

  it('refuses a school of another tenant', async () => {
    const w = await world();
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_SCHOOL_NOT_AVAILABLE',
    );
  });

  it.each([
    ['a daily window without a start', { start_minute: undefined }],
    ['a daily window without an end', { end_minute: undefined }],
    ['an empty daily window', { end_minute: 1200 }],
    [
      'a none window with a start',
      { window_kind: 'none' as const, end_minute: undefined },
    ],
    [
      'a none window with an end',
      { window_kind: 'none' as const, start_minute: undefined },
    ],
    ['an unknown time zone', { timezone: 'Mars/Olympus' }],
    ['an end before its start', { effective_to: '2025-01-01T00:00:00.000Z' }],
  ])('refuses %s', async (_label, over) => {
    const w = await world();
    await expect(w.drafts.draft(DRAFTER, draftDto(over))).rejects.toThrow(
      'COMM_QUIET_HOURS_INVALID',
    );
    expect(w.rows.comm_quiet_hours_policy_drafts).toHaveLength(0);
  });

  it('applies a replayed intent once and refuses it for another body', async () => {
    const w = await world();
    const first = await w.drafts.draft(DRAFTER, draftDto());
    await expect(w.drafts.draft(DRAFTER, draftDto())).resolves.toEqual(first);
    expect(w.rows.comm_quiet_hours_policy_drafts).toHaveLength(1);
    await expect(
      w.drafts.draft(DRAFTER, draftDto({ end_minute: 400 })),
    ).rejects.toThrow('COMM_INTENT_REUSED');
    await expect(w.drafts.draft(APPROVER, draftDto())).rejects.toThrow(
      'COMM_INTENT_REUSED',
    );
  });

  it('numbers each channel of each school on its own', async () => {
    const w = await world();
    const next = (n: number, over: Partial<DraftCommQuietHoursDto> = {}) =>
      w.drafts.draft(DRAFTER, draftDto({ intent_id: intent(n), ...over }));
    expect((await next(1)).version).toBe(1);
    expect((await next(2)).version).toBe(2);
    expect((await next(3, { channel: 'email' })).version).toBe(1);
    w.rows.comm_quiet_hours_policies.push(
      {
        tenant_id: IDS.otherTenant,
        organization_id: IDS.school,
        channel: 'sms',
        version: 90,
      },
      {
        tenant_id: IDS.tenant,
        organization_id: IDS.otherSchool,
        channel: 'sms',
        version: 80,
      },
    );
    w.rows.comm_quiet_hours_policy_drafts.push(
      {
        ...w.rows.comm_quiet_hours_policy_drafts[0],
        tenant_id: IDS.otherTenant,
        version: 70,
      },
      {
        ...w.rows.comm_quiet_hours_policy_drafts[0],
        organization_id: IDS.otherSchool,
        version: 60,
      },
    );
    expect((await next(4)).version).toBe(3);
    w.rows.comm_quiet_hours_policies.push({
      tenant_id: IDS.tenant,
      organization_id: IDS.school,
      channel: 'sms',
      version: 9,
    });
    expect((await next(5)).version).toBe(10);
  });
});

describe('AC3 quiet-hours signature', () => {
  it('signs the draft unchanged and the worker then applies it', async () => {
    const w = await world();
    const draft = await w.drafts.draft(
      DRAFTER,
      draftDto({
        window_kind: 'none',
        start_minute: undefined,
        end_minute: undefined,
      }),
    );
    const signed = await w.signer.sign(APPROVER, draft.id, signDto(2));
    expect(signed).toMatchObject({
      version: 1,
      signed_off_by: IDS.approver,
      draft_id: draft.id,
      in_force: true,
    });
    expect(w.rows.audit_logs[1]).toMatchObject({
      user_id: IDS.approver,
      resource_type: 'comm_quiet_hours_policy',
    });
    await expect(worker(w)).resolves.toEqual({ kind: 'dispatch' });
  });

  it('refuses the sign step only, with the invite code, when nobody is named', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    await expect(
      w.unbound.sign(APPROVER, draft.id, signDto(2)),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    await expect(w.signer.sign(DRAFTER, draft.id, signDto(3))).rejects.toThrow(
      'COMM_APPROVER_REQUIRED_INVITE_AND_NAME',
    );
    await expect(worker(w)).resolves.toEqual(NOT_SIGNED);
  });

  it('refuses the drafter even when the school named them', async () => {
    const w = await world();
    w.authority.named.add(IDS.drafter);
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    await expect(w.signer.sign(DRAFTER, draft.id, signDto(2))).rejects.toThrow(
      'COMM_SELF_APPROVAL_REFUSED',
    );
    expect(w.rows.comm_quiet_hours_policies).toHaveLength(0);
  });

  it.each([
    ['another tenant', { tenant_id: IDS.otherTenant }],
    ['another school', { organization_id: IDS.otherSchool }],
  ])('does not sign a draft of %s', async (_label, change) => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    Object.assign(w.rows.comm_quiet_hours_policy_drafts[0], change);
    await expect(w.signer.sign(APPROVER, draft.id, signDto(2))).rejects.toThrow(
      'COMM_QUIET_HOURS_DRAFT_NOT_FOUND',
    );
  });

  it('signs a draft once and never an older version after a newer one', async () => {
    const w = await world();
    const older = await w.drafts.draft(DRAFTER, draftDto());
    const newer = await w.drafts.draft(
      DRAFTER,
      draftDto({ intent_id: intent(2) }),
    );
    const first = await w.signer.sign(APPROVER, newer.id, signDto(3));
    await expect(
      w.signer.sign(APPROVER, newer.id, signDto(3)),
    ).resolves.toEqual(first);
    await expect(w.signer.sign(APPROVER, newer.id, signDto(4))).rejects.toThrow(
      'COMM_QUIET_HOURS_ALREADY_SIGNED',
    );
    await expect(
      w.signer.sign(APPROVER, newer.id, signDto(3, { reason: 'Other' })),
    ).rejects.toThrow('COMM_INTENT_REUSED');
    await expect(w.signer.sign(APPROVER, older.id, signDto(5))).rejects.toThrow(
      'COMM_QUIET_HOURS_STALE_VERSION',
    );
    expect(w.rows.comm_quiet_hours_policies).toHaveLength(1);
  });

  it('refuses a draft whose interval has already ended', async () => {
    const w = await world();
    const draft = await w.drafts.draft(
      DRAFTER,
      draftDto({ effective_to: '2026-02-01T00:00:00.000Z' }),
    );
    await expect(w.signer.sign(APPROVER, draft.id, signDto(2))).rejects.toThrow(
      'COMM_QUIET_HOURS_INVALID',
    );
  });
});

describe('AC5 and AC6 quiet-hours reads', () => {
  it('pages this school only and marks the version in force', async () => {
    const w = await world();
    for (const n of [1, 2]) {
      const draft = await w.drafts.draft(
        DRAFTER,
        draftDto({ intent_id: intent(n) }),
      );
      await w.signer.sign(APPROVER, draft.id, signDto(n + 10));
    }
    const foreign = (rows: Row[]) =>
      rows.push(
        { ...rows[0], id: 'x1', tenant_id: IDS.otherTenant },
        { ...rows[0], id: 'x2', organization_id: IDS.otherSchool },
      );
    foreign(w.rows.comm_quiet_hours_policy_drafts);
    foreign(w.rows.comm_quiet_hours_policies);
    const query = { organization_id: IDS.school };
    const first = await w.reads.listDrafts(DRAFTER, { ...query, limit: 1 });
    expect(first).toMatchObject({ has_more: true });
    const next = await w.reads.listDrafts(DRAFTER, {
      ...query,
      limit: 1,
      after: first.next_cursor!,
    });
    expect(next).toMatchObject({ has_more: false, next_cursor: null });
    expect(next.items[0].id).not.toBe(first.items[0].id);
    const signed = await w.reads.listSigned(APPROVER, query);
    expect(signed).toMatchObject({
      pagination: 'LIVE_KEYSET',
      has_more: false,
    });
    expect(signed.items.map((p) => [p.version, p.in_force])).toEqual([
      [2, true],
      [1, false],
    ]);
  });

  it('refuses a reader who is neither an author nor a named approver', async () => {
    const w = await world();
    w.authority.granted = false;
    await expect(
      w.reads.listSigned(DRAFTER, { organization_id: IDS.school }),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
  });
});

/**
 * Feature 53 FR-004: `organization_id` of the draft, sign and list requests is
 * a school selector, never authority. It is checked against the principal.
 */
describe('FR-004 the quiet-hours school named in a request is checked', () => {
  const sibling = { organization_id: IDS.otherSchool };

  it('draft: refuses another tenant school and a sibling school, writing nothing', async () => {
    const w = await world();
    await expect(w.drafts.draft(DRAFTER, draftDto(sibling))).rejects.toThrow(
      'COMM_CAPABILITY_NOT_GRANTED',
    );
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(w.drafts.draft(DRAFTER, draftDto())).rejects.toThrow(
      'COMM_SCHOOL_NOT_AVAILABLE',
    );
    expect(w.rows.comm_quiet_hours_policy_drafts).toHaveLength(0);
  });

  it('sign: refuses another tenant school and a sibling school, writing nothing', async () => {
    const w = await world();
    const draft = await w.drafts.draft(DRAFTER, draftDto());
    await expect(
      w.signer.sign(APPROVER, draft.id, signDto(2, sibling)),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(w.signer.sign(APPROVER, draft.id, signDto(3))).rejects.toThrow(
      'COMM_SCHOOL_NOT_AVAILABLE',
    );
    expect(w.rows.comm_quiet_hours_policies).toHaveLength(0);
  });

  it('lists: refuses another tenant school and a sibling school', async () => {
    const w = await world();
    for (const list of [
      () => w.reads.listDrafts(APPROVER, sibling),
      () => w.reads.listSigned(APPROVER, sibling),
    ]) {
      await expect(list()).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    }
    w.rows.organizations[0].tenant_id = IDS.otherTenant;
    await expect(
      w.reads.listSigned(APPROVER, { organization_id: IDS.school }),
    ).rejects.toThrow('COMM_SCHOOL_NOT_AVAILABLE');
  });
});
