import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import {
  decideRetrieval,
  PROXY_CHUNK_BYTES,
  RETRIEVAL_DENIAL_INPUTS,
  RETRIEVAL_GRANT_TTL_SECONDS,
  type RetrievalJobView,
} from './cohort-export-retrieval.helper';
import {
  decidePhysicalIssue,
  isMinimumNotice,
  MINIMUM_NOTICE_KEYS,
  PHYSICAL_ISSUE_ENABLED,
  refusePhysicalIssue,
  toDeliveredRetrievalDto,
} from './cohort-export-delivery.helper';
import { cohortExportVisibleWhere } from './cohort-export-scope.helper';
import { ApiCohortExportLifecycleController } from './api-cohort-export-lifecycle.controller';
import { CohortExportPhysicalIssueRequestDto } from './dto/api-cohort-export.dto';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';

/**
 * BPB-API-COHORT-EXPORT FR-015 (recipient binding) and FR-016 (minimum notice, bounded
 * capability, physical custody). The prisma fake below evaluates the tenant, leaf and
 * recipient predicates the code actually sends, so a missing predicate fails a case.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ME = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const GUARDIAN = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SUBSTITUTE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const EXPORT_ID = '99999999-9999-4999-8999-999999999999';
const DIGEST = 'f'.repeat(64);
const PURPOSE = 'ADMINISTRATIVE_REPORT' as const;
const INTENT = '22222222-2222-4222-8222-222222222222';

type Recipient = {
  recipient_id: string;
  confirmed_at: Date | null;
  revoked_at: Date | null;
};

interface World {
  jobExpiresAt?: Date;
  recipients?: Recipient[];
  roles?: Array<{ role: string; organization_id: string | null }>;
  grants?: Record<string, string[]>;
  existingGrant?: Record<string, unknown> | null;
}

function inScope(
  where: any,
  row: { tenant_id: string; organization_id: string },
) {
  const clauses: any[] = where.AND ?? [where];
  return clauses.every((c) => {
    if (c.tenant_id && c.tenant_id !== row.tenant_id) return false;
    if (
      c.organization_id?.in &&
      !c.organization_id.in.includes(row.organization_id)
    )
      return false;
    if (c.id && c.id !== EXPORT_ID) return false;
    return true;
  });
}

function world(w: World = {}) {
  const writes: string[] = [];
  const touched = new Set<string>();
  const job = {
    id: EXPORT_ID,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    purpose: PURPOSE,
    state: 'READY',
    artifact_digest: DIGEST,
    expires_at: w.jobExpiresAt ?? new Date(Date.now() + 86_400_000),
    official_document: false,
    issuer_key_id: null,
  };
  const recipients = (
    w.recipients ?? [
      { recipient_id: ME, confirmed_at: new Date(0), revoked_at: null },
    ]
  ).map((r) => ({
    ...r,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    export_id: EXPORT_ID,
  }));
  const tx = {
    export_disclosure_receipts: {
      create: jest.fn(async () => writes.push('receipt')),
    },
    export_retrievals: {
      create: jest.fn(async () => writes.push('grant')),
      updateMany: jest.fn(),
    },
    audit_logs: { create: jest.fn(async () => writes.push('audit')) },
  };
  const models: Record<string, unknown> = {
    export_jobs: {
      findFirst: jest.fn(async ({ where }: any) =>
        inScope(where, job) ? job : null,
      ),
    },
    export_recipients: {
      findMany: jest.fn(async ({ where }: any) =>
        recipients.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.organization_id === where.organization_id &&
            r.export_id === where.export_id &&
            (where.recipient_id === undefined ||
              r.recipient_id === where.recipient_id),
        ),
      ),
    },
    export_artifacts: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          object_ref: 'tenant/secret-path.csv',
          size_bytes: 10,
        }),
    },
    export_retrievals: {
      findFirst: jest.fn().mockResolvedValue(w.existingGrant ?? null),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          w.roles ?? [{ role: 'admin', organization_id: SCHOOL_A }],
        ),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  // Records every model the retrieval path reads, so a finance read would be visible.
  const prisma = new Proxy(models, {
    get(target, prop: string) {
      touched.add(prop);
      return target[prop];
    },
  });
  const grants = w.grants ?? {
    [cohortExportCapability(PURPOSE, 'RETRIEVE')]: ['admin', 'bursar'],
  };
  const svc = new CohortExportRetrievalService(
    prisma as never,
    {} as never,
    grants,
  );
  return { svc, writes, touched, models };
}

const actor = (
  actorId: string,
  schools: string[],
  roles: string[] = ['admin'],
) => ({
  tenantId: TENANT,
  actorId,
  roles,
  scope: { tenantWide: false, organizationIds: schools },
});
const dto = { intent_id: INTENT, purpose: PURPOSE };
const NOT_FOUND = { response: { code: 'EXPORT.NOT_FOUND' } };

describe('FR-015 recipient binding before any byte', () => {
  it('FR-015: a sibling-school finance role cannot obtain a capability for another school', async () => {
    const { svc, writes, models } = world({
      roles: [{ role: 'bursar', organization_id: SCHOOL_B }],
      recipients: [
        { recipient_id: ME, confirmed_at: new Date(0), revoked_at: null },
      ],
    });
    await expect(
      svc.grant(actor(ME, [SCHOOL_B], ['bursar']), EXPORT_ID, dto),
    ).rejects.toMatchObject(NOT_FOUND);
    // The leaf predicate is in the job read itself, so nothing else is read or written.
    const where = (models.export_jobs as any).findFirst.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain(SCHOOL_B);
    expect(writes).toEqual([]);
  });

  it('FR-015: an unrelated guardian is denied before bytes', async () => {
    const { svc, writes } = world();
    await expect(
      svc.grant(actor(GUARDIAN, [SCHOOL_A]), EXPORT_ID, dto),
    ).rejects.toMatchObject(NOT_FOUND);
    expect(writes).toEqual([]);
  });

  it('FR-015: a substituted recipient is denied before bytes', async () => {
    // The export is bound to ME; SUBSTITUTE presents itself with the same purpose.
    const { svc, writes, models } = world();
    await expect(
      svc.grant(actor(SUBSTITUTE, [SCHOOL_A]), EXPORT_ID, dto),
    ).rejects.toMatchObject(NOT_FOUND);
    expect(writes).toEqual([]);
    // Only the caller's own binding is read; other recipients are never loaded.
    const where = (models.export_recipients as any).findMany.mock.calls[0][0]
      .where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      export_id: EXPORT_ID,
      recipient_id: SUBSTITUTE,
    });
  });

  it('FR-015: the original recipient replaced by a substitute (revoked) is denied', async () => {
    const { svc, writes } = world({
      recipients: [
        {
          recipient_id: ME,
          confirmed_at: new Date(0),
          revoked_at: new Date(1),
        },
        {
          recipient_id: SUBSTITUTE,
          confirmed_at: new Date(0),
          revoked_at: null,
        },
      ],
    });
    await expect(
      svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto),
    ).rejects.toMatchObject(NOT_FOUND);
    expect(writes).toEqual([]);
  });

  it('FR-015: a revoked purpose (no RETRIEVE capability) is denied', async () => {
    const { svc, writes } = world({ grants: {} });
    await expect(
      svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto),
    ).rejects.toMatchObject(NOT_FOUND);
    expect(writes).toEqual([]);
  });

  it('FR-015: the bound recipient still succeeds (control case)', async () => {
    const { svc, writes } = world();
    const out = await svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    expect(out.purpose).toBe(PURPOSE);
    expect(writes.slice(0, 2)).toEqual(['receipt', 'grant']);
  });

  it('FR-015: list counts reveal no unauthorized row (predicates inside the where)', () => {
    const where = cohortExportVisibleWhere(
      actor(ME, [SCHOOL_A]),
      { [cohortExportCapability(PURPOSE, 'READ')]: ['admin'] },
      {},
    );
    expect(where.AND[0]).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
    expect(where.AND[1]).toEqual({ purpose: { in: [PURPOSE] } });
    const visibility = JSON.stringify(where.AND[3]);
    expect(visibility).toContain(ME);
    expect(visibility).toContain('"revoked_at":null');
    // A caller with no READ capability matches no purpose at all.
    const none = cohortExportVisibleWhere(actor(ME, [SCHOOL_A]), {}, {});
    expect(none.AND[1]).toEqual({ purpose: { in: [] } });
  });

  it('FR-015: a missing fee never denies a separately protected right', async () => {
    const job: RetrievalJobView & { fee_balance_outstanding: boolean } = {
      state: 'READY',
      purpose: PURPOSE,
      organization_id: SCHOOL_A,
      artifact_digest: DIGEST,
      expires_at: new Date('2027-01-01T00:00:00Z'),
      official_document: false,
      issuer_key_id: null,
      origin: 'GENERATED',
      fee_balance_outstanding: true,
    };
    const decision = decideRetrieval(
      job,
      [{ recipient_id: ME, confirmed_at: new Date(0), revoked_at: null }],
      {
        caller_id: ME,
        purpose: PURPOSE,
        caller_scope_covers_leaf: true,
        now: new Date('2026-11-10T10:00:00Z'),
      },
    );
    expect(decision.ok).toBe(true);
    expect(RETRIEVAL_DENIAL_INPUTS.join(' ')).not.toMatch(
      /fee|invoice|payment|balance/,
    );
    // The retrieval path reads no finance model at all.
    const { svc, touched } = world();
    await svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    expect(
      [...touched].filter((m) => /fee|invoice|payment|balance/.test(m)),
    ).toEqual([]);
  });
});

describe('FR-016 minimum notice and bounded capability', () => {
  it('FR-016: the retrieval response carries only the minimum notice', async () => {
    const { svc } = world();
    const out = await svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    expect(Object.keys(out.delivery_notice).sort()).toEqual([
      ...MINIMUM_NOTICE_KEYS,
    ]);
    expect(isMinimumNotice(out.delivery_notice)).toBe(true);
    expect(out.delivery_notice).toMatchObject({
      export_id: EXPORT_ID,
      purpose: PURPOSE,
    });
    // No learner, file name, storage path or bytes anywhere in the response.
    const body = JSON.stringify(out);
    expect(body).not.toContain('secret-path');
    // chunk_bytes is the FR-016 proxy-chunk cutoff bound, not file content.
    expect(body).not.toMatch(
      /object_ref|file_name|filename|learner|student|(?<!chunk_)bytes"/,
    );
    expect(out.chunk_bytes).toBe(PROXY_CHUNK_BYTES);
  });

  it('FR-016: the capability is purpose-bound with an explicit accepted expiry and proxy cutoff', async () => {
    const before = Date.now();
    const { svc } = world();
    const out = await svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    expect(out.purpose).toBe(PURPOSE);
    expect(out.cutoff_boundary).toBe('CHUNK');
    expect(out.delivery_notice.capability_expires_at).toBe(out.expires_at);
    expect(Date.parse(out.expires_at) - before).toBeLessThanOrEqual(
      RETRIEVAL_GRANT_TTL_SECONDS * 1000 + 1000,
    );
    expect(out.delivery_notice.expiry_statement).toMatch(/does not recall/);
  });

  it('FR-016: a job expiring before the TTL bounds the capability expiry', async () => {
    const soon = new Date(Date.now() + 60_000);
    const { svc } = world({ jobExpiresAt: soon });
    const out = await svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    expect(out.expires_at).toBe(soon.toISOString());
    expect(out.delivery_notice.capability_expires_at).toBe(soon.toISOString());
  });

  it('FR-016: a replayed live grant returns the same minimum notice', async () => {
    const expires = new Date(Date.now() + 120_000);
    const first = world();
    const fresh = await first.svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    const replay = world({
      existingGrant: {
        id: fresh.retrieval_id,
        export_id: EXPORT_ID,
        requester_id: ME,
        purpose: PURPOSE,
        artifact_digest: DIGEST,
        expires_at: expires,
        revoked_at: null,
        request_digest: null,
      },
    });
    const out = await replay.svc.grant(actor(ME, [SCHOOL_A]), EXPORT_ID, dto);
    expect(out.retrieval_id).toBe(fresh.retrieval_id);
    expect(isMinimumNotice(out.delivery_notice)).toBe(true);
    expect(out.delivery_notice.capability_expires_at).toBe(
      expires.toISOString(),
    );
    expect(replay.writes).toEqual([]);
  });

  it('FR-016: the delivered DTO builder never emits a non-minimum notice', () => {
    const out = toDeliveredRetrievalDto({
      exportId: EXPORT_ID,
      purpose: PURPOSE,
      retrievalId: INTENT,
      expiresAt: new Date('2026-11-10T10:05:00Z'),
      artifactDigest: DIGEST,
    });
    expect(isMinimumNotice(out.delivery_notice)).toBe(true);
    expect(isMinimumNotice({ ...out.delivery_notice, learner_name: 'x' })).toBe(
      false,
    );
  });
});

describe('FR-016 physical issue stays disabled (deny-by-default)', () => {
  const custody = {
    intent_id: INTENT,
    recipient_id: ME,
    handed_over_at: '2026-11-10T10:00:00Z',
    custody_receipt_ref: 'CR-2026-001',
  };

  it('FR-016: no V1 profile enables physical issue', () => {
    expect(PHYSICAL_ISSUE_ENABLED).toBe(false);
    expect(decidePhysicalIssue({ actorId: GUARDIAN }, custody)).toEqual({
      ok: false,
      reason: 'DISABLED',
    });
  });

  it('FR-016: POST /exports/:id/physical-issues refuses with the disabled-operation response', () => {
    const controller = new ApiCohortExportLifecycleController(
      {} as never,
      {} as never,
    );
    const req = {
      user: { tenant_id: TENANT, sub: ME },
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    };
    let thrown: any;
    try {
      controller.physicalIssue(req as never, EXPORT_ID, custody);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toMatchObject({
      response: { code: 'EXPORT.PURPOSE.DISABLED' },
    });
    expect(() => refusePhysicalIssue({ actorId: ME }, custody)).toThrow();
  });

  it('FR-016: when enabled, a physical issue retains recipient and custody receipt', () => {
    const ok = decidePhysicalIssue({ actorId: GUARDIAN }, custody, true);
    expect(ok).toEqual({
      ok: true,
      custody: {
        recipient_id: ME,
        handed_over_by: GUARDIAN,
        handed_over_at: custody.handed_over_at,
        custody_receipt_ref: 'CR-2026-001',
      },
    });
    expect(
      decidePhysicalIssue({ actorId: GUARDIAN }, { recipient_id: ME }, true),
    ).toEqual({ ok: false, reason: 'CUSTODY_INCOMPLETE' });
  });

  it('FR-016: the physical issue DTO rejects a missing or malformed custody receipt', async () => {
    const good = plainToInstance(CohortExportPhysicalIssueRequestDto, custody);
    expect(await validate(good)).toHaveLength(0);
    const bad = plainToInstance(CohortExportPhysicalIssueRequestDto, {
      intent_id: INTENT,
      recipient_id: 'not-a-uuid',
      handed_over_at: 'yesterday',
      custody_receipt_ref: '',
    });
    const props = (await validate(bad)).map((e) => e.property).sort();
    expect(props).toEqual([
      'custody_receipt_ref',
      'handed_over_at',
      'recipient_id',
    ]);
  });
});
