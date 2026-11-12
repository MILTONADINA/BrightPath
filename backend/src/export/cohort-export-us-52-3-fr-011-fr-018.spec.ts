import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildMinimumDeliveryNotice,
  decideRetrieval,
  EXPORT_IRREVERSIBILITY_NOTICE,
  grantReuseDecision,
  proxyMayServeNextChunk,
  RETRIEVAL_DENIAL_INPUTS,
  RETRIEVAL_GRANT_TTL_SECONDS,
  validatePhysicalIssueCustody,
  type RetrievalJobView,
  type RetrievalRecipientView,
} from './cohort-export-retrieval.helper';
import { decideIssue } from './cohort-export-issuance.helper';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';

const NOW = new Date('2026-11-10T10:00:00Z');
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ME = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const DIGEST = 'f'.repeat(64);

const job: RetrievalJobView = {
  state: 'READY',
  purpose: 'ADMINISTRATIVE_REPORT',
  organization_id: A,
  artifact_digest: DIGEST,
  expires_at: new Date('2026-11-11T00:00:00Z'),
  official_document: false,
  issuer_key_id: null,
  origin: 'GENERATED',
};
const recipients: RetrievalRecipientView[] = [
  { recipient_id: ME, confirmed_at: new Date('2026-11-09'), revoked_at: null },
];
const req = {
  caller_id: ME,
  purpose: 'ADMINISTRATIVE_REPORT' as const,
  caller_scope_covers_leaf: true,
  now: NOW,
};

describe('US-52.3 / FR-014 / FR-015 retrieval denial matrix', () => {
  it('US-52.3: the authorized confirmed recipient gets a bounded grant', () => {
    const d = decideRetrieval(job, recipients, req);
    expect(d.ok).toBe(true);
    if (d.ok) {
      expect(d.grant_expires_at.getTime() - NOW.getTime()).toBe(
        RETRIEVAL_GRANT_TTL_SECONDS * 1000,
      );
    }
  });

  it.each([
    ['wrong caller', { ...req, caller_id: OTHER }, 'RECIPIENT_MISMATCH'],
    [
      'wrong purpose',
      { ...req, purpose: 'REGULATOR_HANDOVER' as const },
      'WRONG_PURPOSE',
    ],
    [
      'scope lost (sibling school)',
      { ...req, caller_scope_covers_leaf: false },
      'SCOPE_LOST',
    ],
    [
      'substituted artifact',
      { ...req, expected_digest: 'e'.repeat(64) },
      'ARTIFACT_MISMATCH',
    ],
    [
      'after expiry',
      { ...req, now: new Date('2026-11-12T00:00:00Z') },
      'EXPIRED',
    ],
  ])('FR-014: %s is denied before any byte', (_label, request, denial) => {
    expect(decideRetrieval(job, recipients, request)).toEqual({
      ok: false,
      denial,
    });
  });

  it('FR-015: an unconfirmed or revoked recipient is denied', () => {
    expect(
      decideRetrieval(job, [{ ...recipients[0], confirmed_at: null }], req),
    ).toEqual({ ok: false, denial: 'RECIPIENT_MISMATCH' });
    expect(
      decideRetrieval(
        job,
        [{ ...recipients[0], revoked_at: new Date('2026-11-10T09:00:00Z') }],
        req,
      ),
    ).toEqual({ ok: false, denial: 'RECIPIENT_REVOKED' });
  });

  it('FR-015: a missing fee is not a retrieval input', () => {
    expect(RETRIEVAL_DENIAL_INPUTS).not.toContain('fee_balance' as never);
  });

  it('FR-014: a revoked export denies issuance and renewal', () => {
    expect(
      decideRetrieval(
        { ...job, state: 'REVOKED_FOR_FUTURE_ACCESS' },
        recipients,
        req,
      ),
    ).toEqual({ ok: false, denial: 'REVOKED' });
  });

  it('FR-014: the proxy stops at the next chunk after expiry, revocation or substitution', () => {
    const d = decideRetrieval(job, recipients, req);
    const grant = {
      export_id: 'e',
      requester_id: ME,
      purpose: 'ADMINISTRATIVE_REPORT' as const,
      artifact_digest: DIGEST,
      expires_at: new Date(NOW.getTime() + 60_000),
      revoked_at: null,
    };
    expect(proxyMayServeNextChunk(grant, d, ME, NOW)).toBe(true);
    expect(
      proxyMayServeNextChunk({ ...grant, revoked_at: NOW }, d, ME, NOW),
    ).toBe(false);
    expect(
      proxyMayServeNextChunk(grant, d, ME, new Date(NOW.getTime() + 120_000)),
    ).toBe(false);
    expect(proxyMayServeNextChunk(grant, d, OTHER, NOW)).toBe(false);
    expect(
      proxyMayServeNextChunk({ ...grant, artifact_digest: 'x' }, d, ME, NOW),
    ).toBe(false);
    expect(proxyMayServeNextChunk(null, d, ME, NOW)).toBe(false);
  });

  it('FR-014: a replay reuses a live grant and re-authorizes after expiry', () => {
    const live = {
      export_id: 'e',
      requester_id: ME,
      purpose: 'ADMINISTRATIVE_REPORT' as const,
      artifact_digest: DIGEST,
      expires_at: new Date(NOW.getTime() + 60_000),
      revoked_at: null,
    };
    expect(grantReuseDecision(live, 'd', 'd', NOW)).toBe('REUSE');
    expect(grantReuseDecision(live, 'd', 'other', NOW)).toBe('KEY_REUSED');
    expect(
      grantReuseDecision({ ...live, expires_at: NOW }, 'd', 'd', NOW),
    ).toBe('NEW');
  });
});

describe('FR-011 disclosure receipt before the grant', () => {
  function service(receiptFails: boolean) {
    const order: string[] = [];
    const tx = {
      export_disclosure_receipts: {
        create: jest.fn(async () => {
          order.push('receipt');
          if (receiptFails) throw new Error('receipt store down');
        }),
      },
      export_retrievals: {
        create: jest.fn(async () => order.push('grant')),
        updateMany: jest.fn(),
      },
      audit_logs: { create: jest.fn(async () => order.push('audit')) },
    };
    const prisma = {
      export_jobs: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'e1',
          organization_id: A,
          purpose: 'ADMINISTRATIVE_REPORT',
          state: 'READY',
          artifact_digest: DIGEST,
          expires_at: new Date(Date.now() + 86_400_000),
          official_document: false,
          issuer_key_id: null,
        }),
      },
      export_recipients: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { recipient_id: ME, confirmed_at: new Date(0), revoked_at: null },
          ]),
      },
      export_artifacts: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ object_ref: 'o', size_bytes: 10 }),
      },
      export_retrievals: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: A }]),
      },
      $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
        fn(tx),
      ),
    };
    const grants = {
      [cohortExportCapability('ADMINISTRATIVE_REPORT', 'RETRIEVE')]: ['admin'],
    };
    const svc = new CohortExportRetrievalService(
      prisma as never,
      {} as never,
      grants,
    );
    return { svc, order };
  }
  const actor = {
    tenantId: '11111111-1111-4111-8111-111111111111',
    actorId: ME,
    roles: ['admin'],
    scope: { tenantWide: false, organizationIds: [A] },
  };
  const dto = {
    intent_id: '22222222-2222-4222-8222-222222222222',
    purpose: 'ADMINISTRATIVE_REPORT' as const,
  };

  it('FR-011: the receipt is written before the grant in one transaction', async () => {
    const { svc, order } = service(false);
    const out = await svc.grant(actor, 'e1', dto);
    expect(order.slice(0, 2)).toEqual(['receipt', 'grant']);
    expect(out.irreversibility_notice).toBe(EXPORT_IRREVERSIBILITY_NOTICE);
  });

  it('FR-011: when the receipt cannot be retained no grant is issued', async () => {
    const { svc, order } = service(true);
    await expect(svc.grant(actor, 'e1', dto)).rejects.toMatchObject({
      response: { code: 'EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE' },
    });
    expect(order).not.toContain('grant');
  });
});

describe('FR-012 / FR-013 honest irreversibility', () => {
  it('FR-012: the notice never claims recall', () => {
    expect(EXPORT_IRREVERSIBILITY_NOTICE).toMatch(/cannot be recalled/);
    expect(EXPORT_IRREVERSIBILITY_NOTICE).not.toMatch(
      /has been recalled|will be recalled/,
    );
  });

  it('FR-013: the runbook records that delivered bytes cannot be recalled', () => {
    const runbook = readFileSync(
      join(__dirname, '../../../docs/runbooks/export-revocation.md'),
      'utf8',
    );
    expect(runbook).toMatch(/cannot be recalled/);
    expect(runbook).toMatch(/Revoke access to an export/);
  });
});

describe('FR-016 minimum notice and physical custody', () => {
  it('FR-016: a digital delivery carries only the minimum notice', () => {
    const n = buildMinimumDeliveryNotice('e1', 'ADMINISTRATIVE_REPORT', NOW);
    expect(Object.keys(n).sort()).toEqual([
      'capability_expires_at',
      'expiry_statement',
      'export_id',
      'irreversibility_notice_key',
      'purpose',
    ]);
    expect(n.expiry_statement).toMatch(/does not recall/);
  });

  it('FR-016: a physical issue keeps recipient and custody receipt', () => {
    expect(
      validatePhysicalIssueCustody({
        recipient_id: ME,
        handed_over_by: OTHER,
        handed_over_at: NOW.toISOString(),
        custody_receipt_ref: 'R-1',
      }),
    ).toBe(true);
    expect(validatePhysicalIssueCustody({ recipient_id: ME })).toBe(false);
  });
});

describe('FR-018 issuer authority separation', () => {
  it('FR-018: a USABLE upload gains no issuer authority', () => {
    expect(
      decideIssue({
        origin: 'UPLOAD',
        render_complete: true,
        source_complete: true,
        all_results_published: true,
        state: 'VERIFIED',
        issuer_key_id: 'k',
        upload_status: 'USABLE',
        scan_status: 'CLEAN',
      }),
    ).toBe('UPLOAD_HAS_NO_ISSUER_AUTHORITY');
  });

  it('FR-018: retrieval of an official document without issuer key is denied', () => {
    expect(
      decideRetrieval(
        { ...job, official_document: true, issuer_key_id: null },
        recipients,
        req,
      ),
    ).toEqual({ ok: false, denial: 'ISSUER_AUTHORITY_MISSING' });
    expect(
      decideRetrieval(
        {
          ...job,
          official_document: true,
          issuer_key_id: 'k',
          origin: 'UPLOAD',
        },
        recipients,
        req,
      ),
    ).toEqual({ ok: false, denial: 'ISSUER_AUTHORITY_MISSING' });
  });
});
