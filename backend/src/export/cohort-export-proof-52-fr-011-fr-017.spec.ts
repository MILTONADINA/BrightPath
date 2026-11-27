import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import {
  decideRetrieval,
  EXPORT_IRREVERSIBILITY_NOTICE,
  grantReuseDecision,
  proxyMayServeNextChunk,
  type GrantView,
  type RetrievalJobView,
} from './cohort-export-retrieval.helper';
import {
  decidePhysicalIssue,
  isMinimumNotice,
} from './cohort-export-delivery.helper';
import {
  retainedReportView,
  type RetainedReportEnvelope,
} from './cohort-export-offline.helper';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';

const TEN = '11111111-1111-4111-8111-111111111111';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ME = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const STRANGER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const DIGEST = 'f'.repeat(64);
const DL = 'BP-EXPORT-DOWNLOAD-001';
const RT = 'BP-EXPORT-RETRIEVE-001';

interface World {
  state?: string;
  recipients?: Array<{
    recipient_id: string;
    confirmed_at: Date | null;
    revoked_at: Date | null;
  }>;
  roles?: Array<{ role: string; organization_id: string }>;
  receiptFails?: boolean;
  existing?: Record<string, unknown> | null;
  expiresAt?: Date;
}

function world(w: World = {}) {
  const order: string[] = [];
  const tx = {
    export_disclosure_receipts: {
      create: jest.fn(async (a: unknown) => {
        order.push('receipt');
        if (w.receiptFails) throw new Error('store down');
        return a;
      }),
    },
    export_retrievals: {
      create: jest.fn(async () => order.push('grant')),
      updateMany: jest.fn(),
    },
    audit_logs: { create: jest.fn(async () => order.push('audit')) },
  };
  const jobFind = jest.fn().mockResolvedValue({
    id: 'e1',
    organization_id: A,
    purpose: 'ADMINISTRATIVE_REPORT',
    state: w.state ?? 'READY',
    artifact_digest: DIGEST,
    expires_at: w.expiresAt ?? new Date(Date.now() + 86_400_000),
    official_document: false,
    issuer_key_id: null,
  });
  const retrievalsFind = jest.fn().mockResolvedValue(w.existing ?? null);
  const prisma = {
    export_jobs: { findFirst: jobFind },
    export_recipients: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          w.recipients ?? [
            { recipient_id: ME, confirmed_at: new Date(0), revoked_at: null },
          ],
        ),
    },
    export_artifacts: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ object_ref: 'obj', size_bytes: 10 }),
    },
    export_retrievals: { findFirst: retrievalsFind },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(w.roles ?? [{ role: 'admin', organization_id: A }]),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const store = {
    readChunk: jest.fn().mockResolvedValue(Buffer.from('0123456789')),
  };
  const grants = {
    [cohortExportCapability('ADMINISTRATIVE_REPORT', 'RETRIEVE')]: ['admin'],
  };
  const svc = new CohortExportRetrievalService(
    prisma as never,
    store as never,
    grants,
  );
  return { svc, order, tx, store, retrievalsFind };
}
const actor = (id = ME, orgs = [A]) => ({
  tenantId: TEN,
  actorId: id,
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: orgs },
});
const dto = {
  intent_id: '22222222-2222-4222-8222-222222222222',
  purpose: 'ADMINISTRATIVE_REPORT' as const,
};

describe(`${DL} FR-011 receipt before capability`, () => {
  it(`${DL} FR-011: a successful grant writes receipt, then grant, then audit, all in one transaction, bound to the artifact digest`, async () => {
    const { svc, order, tx } = world();
    await svc.grant(actor(), 'e1', dto);
    expect(order).toEqual(['receipt', 'grant', 'audit']);
    const receipt = tx.export_disclosure_receipts.create.mock.calls[0][0] as {
      data: Record<string, unknown>;
    };
    expect(receipt.data).toMatchObject({
      tenant_id: TEN,
      organization_id: A,
      export_id: 'e1',
      requester_id: ME,
      artifact_digest: DIGEST,
    });
  });

  it(`${DL} FR-011: a receipt failure fails the retrieval before any grant or audit row exists`, async () => {
    const { svc, order } = world({ receiptFails: true });
    await expect(svc.grant(actor(), 'e1', dto)).rejects.toMatchObject({
      response: { code: 'EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE' },
    });
    expect(order).toEqual(['receipt']);
  });

  it(`${DL} FR-011: a requester whose capability was removed since the export was generated is denied with the absent-export answer and no receipt`, async () => {
    const { svc, order } = world({ roles: [] });
    await expect(svc.grant(actor(), 'e1', dto)).rejects.toMatchObject({
      status: 404,
    });
    expect(order).toEqual([]);
  });

  it(`${DL} FR-011: a revoked, expired or unfinished export is denied before the receipt`, async () => {
    for (const state of [
      'REVOKED_FOR_FUTURE_ACCESS',
      'EXPIRED',
      'PURGED',
      'GENERATING',
    ]) {
      const { svc, order } = world({ state });
      await expect(svc.grant(actor(), 'e1', dto)).rejects.toMatchObject({
        status: 404,
      });
      expect(order).toEqual([]);
    }
  });
});

describe(`${DL} FR-012 FR-013 proxy stops, delivered bytes never recalled`, () => {
  const liveGrant = {
    id: 'r1',
    export_id: 'e1',
    requester_id: ME,
    purpose: 'ADMINISTRATIVE_REPORT',
    artifact_digest: DIGEST,
    expires_at: new Date(Date.now() + 60_000),
    revoked_at: null,
  };

  it(`${DL} FR-012: a proxy chunk is served while the grant is live and the export is READY`, async () => {
    const { svc, store } = world({ existing: liveGrant });
    const out = await svc.readChunk(actor(), 'e1', 'r1', 0);
    expect(out.bytes.toString()).toBe('0123456789');
    expect(out.last).toBe(true);
    expect(store.readChunk).toHaveBeenCalledTimes(1);
  });

  it(`${DL} FR-013: after revocation of the export the next chunk is refused and no byte is read from the store`, async () => {
    const { svc, store } = world({
      existing: liveGrant,
      state: 'REVOKED_FOR_FUTURE_ACCESS',
    });
    await expect(svc.readChunk(actor(), 'e1', 'r1', 0)).rejects.toMatchObject({
      status: 404,
    });
    expect(store.readChunk).not.toHaveBeenCalled();
  });

  it(`${DL} FR-012: an expired or revoked grant stops the proxy at the next boundary`, async () => {
    for (const g of [
      { ...liveGrant, expires_at: new Date(Date.now() - 1) },
      { ...liveGrant, revoked_at: new Date(Date.now() - 1) },
    ]) {
      const { svc, store } = world({ existing: g });
      await expect(svc.readChunk(actor(), 'e1', 'r1', 0)).rejects.toMatchObject(
        { status: 404 },
      );
      expect(store.readChunk).not.toHaveBeenCalled();
    }
  });

  it(`${DL} FR-012: the irreversibility notice says copies are not recalled and never claims recall`, () => {
    expect(EXPORT_IRREVERSIBILITY_NOTICE).toMatch(/cannot be recalled/i);
    expect(EXPORT_IRREVERSIBILITY_NOTICE).toMatch(
      /stops future downloads only/i,
    );
    expect(EXPORT_IRREVERSIBILITY_NOTICE).not.toMatch(
      /\b(erased|wiped|deleted from)\b/i,
    );
  });

  it(`${DL} FR-013: a grant for another caller or another artifact digest is never served`, () => {
    const g: GrantView = {
      export_id: 'e1',
      requester_id: ME,
      purpose: 'ADMINISTRATIVE_REPORT',
      artifact_digest: DIGEST,
      expires_at: new Date(Date.now() + 1000),
      revoked_at: null,
    };
    const ok = {
      ok: true as const,
      artifact_digest: DIGEST,
      grant_expires_at: g.expires_at,
    };
    const now = new Date();
    expect(proxyMayServeNextChunk(g, ok, ME, now)).toBe(true);
    expect(proxyMayServeNextChunk(g, ok, STRANGER, now)).toBe(false);
    expect(
      proxyMayServeNextChunk(
        g,
        { ...ok, artifact_digest: 'e'.repeat(64) },
        ME,
        now,
      ),
    ).toBe(false);
    expect(proxyMayServeNextChunk(null, ok, ME, now)).toBe(false);
  });
});

describe(`${RT} FR-014 bounded retrieval`, () => {
  it(`${RT} FR-014: an unconfirmed stranger and a caller scoped to a sibling school get the same absent-export denial and no receipt`, async () => {
    const a = world({ recipients: [] });
    await expect(a.svc.grant(actor(STRANGER), 'e1', dto)).rejects.toMatchObject(
      { status: 404 },
    );
    expect(a.order).toEqual([]);
    const b = world();
    (
      b as unknown as {
        svc: { prisma: { export_jobs: { findFirst: jest.Mock } } };
      }
    ).svc.prisma.export_jobs.findFirst.mockResolvedValue(null);
    await expect(b.svc.grant(actor(ME, [B]), 'e1', dto)).rejects.toMatchObject({
      status: 404,
    });
    expect(b.order).toEqual([]);
  });

  it(`${RT} FR-014: an expected digest that differs from the stored artifact (substitution) is denied`, async () => {
    const { svc, order } = world();
    await expect(
      svc.grant(actor(), 'e1', { ...dto, expected_digest: 'e'.repeat(64) }),
    ).rejects.toMatchObject({ status: 404 });
    expect(order).toEqual([]);
  });

  it(`${RT} FR-014: the granted capability expiry never outlives the export expiry and a replay under a new key after expiry re-authorizes`, async () => {
    const soon = new Date(Date.now() + 5000);
    const { svc } = world({ expiresAt: soon });
    const out = await svc.grant(actor(), 'e1', dto);
    expect(new Date(out.expires_at).getTime()).toBeLessThanOrEqual(
      soon.getTime(),
    );
    const expired: GrantView = {
      export_id: 'e1',
      requester_id: ME,
      purpose: 'ADMINISTRATIVE_REPORT',
      artifact_digest: DIGEST,
      expires_at: new Date(Date.now() - 1),
      revoked_at: null,
    };
    expect(grantReuseDecision(expired, 'd', 'd', new Date())).toBe('NEW');
    expect(
      grantReuseDecision(
        { ...expired, expires_at: new Date(Date.now() + 9999) },
        'd',
        'd',
        new Date(),
      ),
    ).toBe('REUSE');
    expect(
      grantReuseDecision(
        { ...expired, expires_at: new Date(Date.now() + 9999) },
        'x',
        'd',
        new Date(),
      ),
    ).toBe('KEY_REUSED');
  });
});

describe(`${RT} FR-015 recipient binding`, () => {
  const job: RetrievalJobView = {
    state: 'READY',
    purpose: 'ADMINISTRATIVE_REPORT',
    organization_id: A,
    artifact_digest: DIGEST,
    expires_at: null,
    official_document: false,
    issuer_key_id: null,
    origin: 'GENERATED',
  };
  const base = {
    caller_id: ME,
    purpose: 'ADMINISTRATIVE_REPORT' as const,
    caller_scope_covers_leaf: true,
    now: new Date('2026-11-10T00:00:00Z'),
  };
  const rec = {
    recipient_id: ME,
    confirmed_at: new Date('2026-11-01'),
    revoked_at: null,
  };

  it(`${RT} FR-015: an unrelated caller, a revoked recipient, a lost scope and a wrong purpose are each denied with a distinct internal reason`, () => {
    expect(
      decideRetrieval(job, [rec], { ...base, caller_id: STRANGER }),
    ).toEqual({ ok: false, denial: 'RECIPIENT_MISMATCH' });
    expect(
      decideRetrieval(
        job,
        [{ ...rec, revoked_at: new Date('2026-11-05') }],
        base,
      ),
    ).toEqual({ ok: false, denial: 'RECIPIENT_REVOKED' });
    expect(
      decideRetrieval(job, [rec], { ...base, caller_scope_covers_leaf: false }),
    ).toEqual({ ok: false, denial: 'SCOPE_LOST' });
    expect(
      decideRetrieval(job, [rec], { ...base, purpose: 'GRADES' as never }),
    ).toEqual({ ok: false, denial: 'WRONG_PURPOSE' });
    expect(decideRetrieval(job, [rec], base)).toMatchObject({ ok: true });
  });

  it(`${RT} FR-015: the recipient lookup is bound to the caller, tenant and export so another recipient's row can never authorize`, async () => {
    const w = world();
    await w.svc.grant(actor(), 'e1', dto);
    const prisma = (
      w.svc as unknown as {
        prisma: { export_recipients: { findMany: jest.Mock } };
      }
    ).prisma;
    expect(prisma.export_recipients.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TEN,
      organization_id: A,
      export_id: 'e1',
      recipient_id: ME,
    });
  });
});

describe(`${RT} FR-016 minimum notice and custody`, () => {
  it(`${RT} FR-016: the delivery notice carries exactly the minimum keys and no learner, file name or storage path`, async () => {
    const { svc } = world();
    const out = await svc.grant(actor(), 'e1', dto);
    expect(isMinimumNotice(out.delivery_notice)).toBe(true);
    expect(isMinimumNotice({ ...out.delivery_notice, learner_name: 'x' })).toBe(
      false,
    );
    expect(JSON.stringify(out)).not.toMatch(/obj|object_ref|storage/);
    expect(out.grant_kind).toBe('PROXY');
    expect(out.cutoff_boundary).toBe('CHUNK');
  });

  it(`${RT} FR-016: a physical issue is disabled by default and, when enabled, derives the hand-over actor from the server and needs a custody receipt`, () => {
    const input = {
      recipient_id: ME,
      handed_over_at: '2026-11-10T10:00:00Z',
      custody_receipt_ref: 'rcpt-1',
    };
    expect(decidePhysicalIssue({ actorId: 'staff' }, input)).toEqual({
      ok: false,
      reason: 'DISABLED',
    });
    const on = decidePhysicalIssue(
      { actorId: 'staff' },
      { ...input, handed_over_by: 'forged' } as never,
      true,
    );
    expect(on).toMatchObject({
      ok: true,
      custody: { handed_over_by: 'staff' },
    });
    expect(
      decidePhysicalIssue(
        { actorId: 'staff' },
        { ...input, custody_receipt_ref: undefined },
        true,
      ),
    ).toEqual({ ok: false, reason: 'CUSTODY_INCOMPLETE' });
  });
});

describe(`${RT} FR-017 retained offline report`, () => {
  const env: RetainedReportEnvelope = {
    export_id: 'e1',
    artifact_digest: DIGEST,
    as_of: '2026-11-10T08:00:00.000Z',
    expires_at: '2026-11-11T00:00:00.000Z',
    revoked_at: null,
    encrypted: true,
  };
  it(`${RT} FR-017: V1 default purges any retained report, and an approved profile locks on expiry boundary exactly and revocation`, () => {
    const now = new Date('2026-11-10T12:00:00Z');
    expect(retainedReportView(env, now)).toEqual({
      mode: 'PURGE',
      reason: 'PROFILE_NOT_APPROVED',
    });
    expect(retainedReportView(env, new Date(env.expires_at), true)).toEqual({
      mode: 'LOCKED',
      reason: 'EXPIRED',
    });
    expect(
      retainedReportView({ ...env, revoked_at: now.toISOString() }, now, true),
    ).toEqual({ mode: 'LOCKED', reason: 'REVOKED' });
    const view = retainedReportView(env, now, true);
    expect(view).toMatchObject({ mode: 'VIEW', current_data: false });
    expect(JSON.stringify(view)).toContain(env.as_of);
  });
});
