/**
 * FR-018 (BP-BLUEPRINT-0730-001): the governed wire prerequisite lifecycle and
 * the only reader it feeds. Settlement is disabled, so every attempt is DENIED;
 * what a published version changes is the recorded denial reasons.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { NoNamedEvidenceApprover } from './governed-evidence/evidence-contract';
import {
  build,
  ctx,
  Harness,
  reviewer,
} from './governed-evidence/evidence-fixtures.spec';
import { AlumniWiresService } from './alumni-wires.service';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { AlumniWirePrerequisitesService } from './alumni-wire-prerequisites.service';
import type { AlumniOutcomesContext } from './alumni-outcomes-scope.helper';

const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OTHER_SCHOOL = ID(902);
const OTHER_TENANT = ID(901);
/** What the wire recorded before this lifecycle existed, with no row. */
const NONE = ['WIRE_SETTLEMENT_DISABLED', 'UNKNOWN_COUNTRY', 'UNKNOWN_ACCOUNT'];

function draftBody(intent: number, extra: Record<string, unknown> = {}) {
  return {
    organization_id: ctx.organizationId,
    intent_id: ID(intent),
    country_code: 'GB',
    currency: 'GBP',
    account_ownership_ref: 'ACC-1',
    compliance_ref: 'compliance-case',
    fees_fx_ref: 'fees-schedule',
    callback_reconciliation_ref: 'callback-contract',
    refund_recovery_ref: 'refund-runbook',
    verified_at: '2026-01-05T00:00:00.000Z',
    valid_until: '2099-01-01T00:00:00.000Z',
    policy_version_ref: 'wire-policy-version',
    reason: 'first account',
    ...extra,
  };
}

async function world() {
  const h = await build();
  const service = new AlumniWirePrerequisitesService(
    prismaClientDouble(h.prisma),
    h.approvers,
    h.admission,
  );
  return {
    h,
    service,
    wires: new AlumniWiresService(prismaClientDouble(h.prisma)),
  };
}
type World = Awaited<ReturnType<typeof world>>;

async function publish(
  w: World,
  intent: number,
  extra: Record<string, unknown> = {},
) {
  await w.service.draft(ctx, draftBody(intent, extra));
  return w.service.publish(reviewer, ID(intent));
}

let attempts = 0;
/** The reasons recorded for one wire attempt of the given caller. */
async function reasons(
  w: World,
  account = 'ACC-1',
  caller: AlumniOutcomesContext = ctx,
): Promise<string[]> {
  try {
    await w.wires.initiate(caller, {
      organization_id: caller.organizationId,
      intent_id: ID(700 + ++attempts),
      country_code: 'GB',
      currency: 'GBP',
      account_ref: account,
      amount_minor: '1000',
    });
  } catch (error) {
    expect((error as DomainException).code).toBe(
      ErrorCode.ALUMNI_WIRE_PREREQUISITE_MISSING,
    );
    return ((error as DomainException).details as { reasons: string[] })
      .reasons;
  }
  throw new Error('wire initiation unexpectedly succeeded');
}

const coded = (code: string) => ({ response: { code } });
const prerequisiteRows = (h: Harness) => h.tx.alumni_wire_prerequisites.rows;

describe('FR-018 wire prerequisite lifecycle', () => {
  it('AC4 with nothing published the wire is refused with the same reasons, row and audit as before', async () => {
    const w = await world();
    expect(await reasons(w)).toEqual(NONE);
    expect(w.h.tx.alumni_wire_attempts.rows).toEqual([
      expect.objectContaining({ state: 'DENIED', denial_reasons: NONE }),
    ]);
    expect(w.h.tx.audit_logs.rows.map((r) => r.action)).toEqual([
      'alumni.wire.denied',
    ]);
  });

  it('AC3 AC4 a draft supplies no authority; the named second person publishes it', async () => {
    const w = await world();
    await expect(w.service.draft(ctx, draftBody(1))).resolves.toMatchObject({
      id: ID(1),
      replayed: false,
    });
    expect(prerequisiteRows(w.h)).toEqual([]);
    expect(await reasons(w)).toEqual(NONE);
    await expect(w.service.publish(reviewer, ID(1))).resolves.toMatchObject({
      version: 1,
      replayed: false,
    });
    expect(await reasons(w)).toEqual(['WIRE_SETTLEMENT_DISABLED']);
    expect(w.h.approvers.isNamedApprover).toHaveBeenCalledWith(
      ctx.organizationId,
      'WIRE_PREREQUISITE',
      reviewer.actorId,
      w.h.tx,
    );
    expect(w.h.tx.alumni_evidence_publications.rows).toEqual([
      expect.objectContaining({
        submitted_by: ctx.actorId,
        published_by: reviewer.actorId,
      }),
    ]);
    const audits = w.h.tx.audit_logs.rows.filter((r) =>
      String(r.action).startsWith('alumni.evidence.'),
    );
    expect(audits.map((r) => r.action)).toEqual([
      'alumni.evidence.submitted',
      'alumni.evidence.published',
    ]);
    expect(JSON.stringify(audits)).not.toContain('ACC-1');
  });

  it('AC3 the drafter cannot publish and is told to invite and name an approver', async () => {
    const w = await world();
    await w.service.draft(ctx, draftBody(1));
    await expect(w.service.publish(ctx, ID(1))).rejects.toMatchObject({
      response: {
        code: 'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
        details: {
          action: 'INVITE_AND_NAME_APPROVER',
          approver_family: 'WIRE_PREREQUISITE',
          school_id: ctx.organizationId,
        },
      },
    });
    expect(prerequisiteRows(w.h)).toEqual([]);
    expect(w.h.tx.alumni_evidence_publications.rows).toEqual([]);
  });

  it('AC3 a one-person school drafts, and only the publish step is refused by the default approver binding', async () => {
    const h = await build();
    const service = new AlumniWirePrerequisitesService(
      prismaClientDouble(h.prisma),
      new NoNamedEvidenceApprover(),
      h.admission,
    );
    await service.draft(ctx, draftBody(1));
    for (const caller of [ctx, reviewer])
      await expect(service.publish(caller, ID(1))).rejects.toMatchObject(
        coded('ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED'),
      );
    expect(prerequisiteRows(h)).toEqual([]);
  });

  it('AC4 a newer draft changes nothing; its publication supersedes without editing', async () => {
    const w = await world();
    await publish(w, 1);
    const first = { ...prerequisiteRows(w.h)[0] };
    await w.service.draft(
      ctx,
      draftBody(2, {
        account_ownership_ref: 'ACC-2',
        verified_at: '2026-06-01T00:00:00.000Z',
        supersedes_id: ID(1),
      }),
    );
    expect(await reasons(w, 'ACC-1')).toEqual(['WIRE_SETTLEMENT_DISABLED']);
    await expect(w.service.publish(reviewer, ID(2))).resolves.toMatchObject({
      version: 2,
    });
    expect(await reasons(w, 'ACC-2')).toEqual(['WIRE_SETTLEMENT_DISABLED']);
    expect(await reasons(w, 'ACC-1')).toEqual([
      'WIRE_SETTLEMENT_DISABLED',
      'UNKNOWN_ACCOUNT',
    ]);
    expect(prerequisiteRows(w.h)[0]).toEqual(first);
    expect(prerequisiteRows(w.h)).toHaveLength(2);
  });

  it('AC4 a lapsed latest version is stale and an older one does not return', async () => {
    const w = await world();
    let clock = new Date('2026-12-01T00:00:00Z');
    const service = new AlumniWirePrerequisitesService(
      prismaClientDouble(w.h.prisma),
      w.h.approvers,
      w.h.admission,
      () => clock,
    );
    const old = { ...w, service };
    await publish(old, 1);
    await publish(old, 2, {
      valid_until: '2026-12-02T00:00:00.000Z',
      supersedes_id: ID(1),
    });
    clock = new Date();
    expect(await reasons(w)).toEqual([
      'WIRE_SETTLEMENT_DISABLED',
      'STALE_PREREQUISITE',
    ]);
  });

  it('AC4 a row that no publication names is never used', async () => {
    const w = await world();
    await w.h.tx.alumni_wire_prerequisites.create({
      data: {
        ...draftBody(1),
        id: ID(1),
        tenant_id: ctx.tenantId,
        verified_at: new Date(),
        valid_until: new Date('2099-01-01'),
      },
    });
    expect(await reasons(w)).toEqual(NONE);
  });

  it('AC3 a draft that does not supersede the version in force is refused at publish', async () => {
    const w = await world();
    await publish(w, 1);
    await w.service.draft(ctx, draftBody(2));
    await expect(w.service.publish(reviewer, ID(2))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.VERSION_CONFLICT'),
    );
    expect(prerequisiteRows(w.h)).toHaveLength(1);
  });

  it('AC3 a draft whose stored values no longer match, or has lapsed, is not published', async () => {
    const w = await world();
    await w.service.draft(ctx, draftBody(1));
    const stored = w.h.tx.alumni_evidence_submissions.rows[0];
    const original = stored.payload as Record<string, unknown>;
    stored.payload = { ...original, account_ownership_ref: 'ACC-9' };
    await expect(w.service.publish(reviewer, ID(1))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.SOURCE_CHANGED'),
    );
    stored.payload = null;
    await expect(w.service.publish(reviewer, ID(1))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.SOURCE_CHANGED'),
    );
    stored.payload = original;
    // A lapse is time passing: a clock after the draft's expiry.
    const later = new AlumniWirePrerequisitesService(
      prismaClientDouble(w.h.prisma),
      w.h.approvers,
      w.h.admission,
      () => new Date('2100-01-01T00:00:00Z'),
    );
    await expect(later.publish(reviewer, ID(1))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.POLICY_REQUIRED'),
    );
    // The typed expiry is part of what was submitted: editing it is a change.
    stored.expires_at = new Date('2026-01-01');
    await expect(w.service.publish(reviewer, ID(1))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.SOURCE_CHANGED'),
    );
    expect(prerequisiteRows(w.h)).toEqual([]);
  });

  it('AC3 a draft with an unsupported currency or an impossible window is refused and stores nothing', async () => {
    const w = await world();
    for (const extra of [
      { currency: 'ZZZ' },
      { verified_at: '2098-01-01T00:00:00.000Z' },
      { valid_until: '2026-01-01T00:00:00.000Z' },
    ])
      await expect(
        w.service.draft(ctx, draftBody(1, extra)),
      ).rejects.toMatchObject(coded('ALUMNI.WIRE.PREREQUISITE_INVALID'));
    expect(w.h.tx.alumni_evidence_submissions.rows).toEqual([]);
  });

  it('AC6 a replayed draft and publish apply once; another request under the intent is refused', async () => {
    const w = await world();
    await publish(w, 1);
    await expect(w.service.draft(ctx, draftBody(1))).resolves.toMatchObject({
      replayed: true,
    });
    await expect(w.service.publish(reviewer, ID(1))).resolves.toMatchObject({
      replayed: true,
      version: 1,
    });
    await expect(
      w.service.draft(ctx, draftBody(1, { compliance_ref: 'other' })),
    ).rejects.toMatchObject(coded('ALUMNI.EVIDENCE.REPLAY_CONFLICT'));
    expect(w.h.tx.alumni_evidence_submissions.rows).toHaveLength(1);
    expect(w.h.tx.alumni_evidence_publications.rows).toHaveLength(1);
    expect(prerequisiteRows(w.h)).toHaveLength(1);
  });

  it('AC6 a racing write asks the caller to repeat the same intent', async () => {
    const w = await world();
    w.h.prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    await expect(w.service.draft(ctx, draftBody(1))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.RETRY_SAME_RECEIPT'),
    );
  });

  it('AC6 draft, publish and list refuse in a release that has not admitted them', async () => {
    const h = await build();
    const service = new AlumniWirePrerequisitesService(
      prismaClientDouble(h.prisma),
    );
    const refused = coded('ALUMNI.EVIDENCE.RELEASE_DISABLED');
    await expect(service.draft(ctx, draftBody(1))).rejects.toMatchObject(
      refused,
    );
    await expect(service.publish(reviewer, ID(1))).rejects.toMatchObject(
      refused,
    );
    await expect(service.list(ctx, {})).rejects.toMatchObject(refused);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.tx.alumni_evidence_submissions.findMany).not.toHaveBeenCalled();
  });

  it('AC6 the list shows drafts and versions, pages by key and never exceeds 100', async () => {
    const w = await world();
    await publish(w, 1);
    await publish(w, 2, { supersedes_id: ID(1) });
    await w.service.draft(ctx, draftBody(3, { supersedes_id: ID(2) }));
    const first = await w.service.list(ctx, { limit: 2 });
    expect(
      first.data.map((r) => [r.id, r.state, r.version, r.in_force]),
    ).toEqual([
      [ID(1), 'PUBLISHED', 1, false],
      [ID(2), 'PUBLISHED', 2, true],
    ]);
    expect(first.next_cursor).toBe(ID(2));
    const second = await w.service.list(ctx, { limit: 2, after: ID(2) });
    expect(second.data).toEqual([
      expect.objectContaining({
        id: ID(3),
        state: 'DRAFT',
        version: null,
        in_force: false,
        account_ownership_ref: 'ACC-1',
        supersedes_id: ID(2),
        drafted_by: ctx.actorId,
      }),
    ]);
    expect(second.next_cursor).toBeNull();
    await w.service.list(ctx, { limit: 5000 });
    expect(
      w.h.tx.alumni_evidence_submissions.findMany.mock.calls.at(-1)?.[0].take,
    ).toBe(101);
  });
});

/** Every scope but the caller's own: another school, and another tenant. */
const FOREIGN = [
  ['another school', { organization_id: OTHER_SCHOOL }],
  ['another tenant', { tenant_id: OTHER_TENANT }],
] as const;

describe.each(FOREIGN)('AC5 FR-018 isolation from %s', (_name, scope) => {
  const foreign: AlumniOutcomesContext = {
    ...ctx,
    ...('tenant_id' in scope
      ? { tenantId: scope.tenant_id }
      : { organizationId: scope.organization_id }),
  };

  /** Move every stored lifecycle row of one table out of the caller's scope. */
  const move = (rows: Record<string, unknown>[]) =>
    rows.forEach((row) => Object.assign(row, scope));

  it('the wire never reads its publication', async () => {
    const w = await world();
    await publish(w, 1);
    move(w.h.tx.alumni_evidence_publications.rows);
    move(prerequisiteRows(w.h));
    expect(await reasons(w)).toEqual(NONE);
    expect(await reasons(w, 'ACC-1', foreign)).toEqual([
      'WIRE_SETTLEMENT_DISABLED',
    ]);
  });

  it('the wire never reads its prerequisite row', async () => {
    const w = await world();
    await publish(w, 1);
    move(prerequisiteRows(w.h));
    expect(await reasons(w)).toEqual(NONE);
  });

  it('its draft is neither a replay nor publishable here', async () => {
    const w = await world();
    await w.service.draft(ctx, draftBody(1));
    move(w.h.tx.alumni_evidence_submissions.rows);
    await expect(w.service.publish(reviewer, ID(1))).rejects.toMatchObject(
      coded('ALUMNI.EVIDENCE.UNAVAILABLE'),
    );
    await expect(w.service.draft(ctx, draftBody(1))).resolves.toMatchObject({
      replayed: false,
    });
  });

  it('its publication is neither a replay nor the version in force here', async () => {
    const w = await world();
    await publish(w, 1);
    move(w.h.tx.alumni_evidence_publications.rows);
    await expect(w.service.publish(reviewer, ID(1))).resolves.toMatchObject({
      replayed: false,
      version: 1,
    });
  });

  it('its rows never appear in, or change, this list', async () => {
    const w = await world();
    await publish(w, 1);
    const publications = w.h.tx.alumni_evidence_publications.rows;
    // Foreign history for the same ids and subject, with a higher version.
    publications.push({ ...publications[0], ...scope });
    publications.push({
      ...publications[0],
      ...scope,
      submission_id: ID(50),
      version: 9,
    });
    w.h.tx.alumni_evidence_submissions.rows.push({
      ...w.h.tx.alumni_evidence_submissions.rows[0],
      ...scope,
      id: ID(2),
    });
    const page = await w.service.list(ctx, {});
    expect(page.data.map((r) => [r.id, r.version, r.in_force])).toEqual([
      [ID(1), 1, true],
    ]);
    // A foreign publication alone never marks this school's draft published.
    publications.shift();
    const draft = await w.service.list(ctx, {});
    expect(draft.data.map((r) => [r.state, r.version])).toEqual([
      ['DRAFT', null],
    ]);
  });
});
