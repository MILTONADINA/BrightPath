import {
  AUDIT_GENESIS_HASH,
  auditFactHashInput,
  auditManifestIntact,
  buildAuditExportManifest,
  checkpointSigningPayload,
  computeAuditEventHash,
  verifyAuditChain,
} from '../common/graph-security-audit-policy-helper';
import { verifyPlatformLiveRange } from './audit-platform-chain.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  TEST_TENANT,
  buildTestChain,
  factInput,
  testCheckpoint,
  testSign,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';

/**
 * FR-004: the export carries a signed manifest (count, first and last
 * sequence, chain head hash, checkpoint reference) so insertion, deletion,
 * reorder, truncation and mutation are all detectable.
 */
describe('FR-004 integrity evidence in the manifest', () => {
  const chain = buildTestChain(4);
  const cp = testCheckpoint(chain);
  const manifest = buildAuditExportManifest(
    {
      snapshot_id: 'snap',
      chain_scope: TEST_TENANT,
      tenant_id: TEST_TENANT,
      organization_id: null,
      purpose: 'LEGAL_HOLD',
      window_start: '2026-11-01T00:00:00.000Z',
      window_end: '2026-11-02T00:00:00.000Z',
      upper_sequence: 4,
      policy_version: 'AUDIT-REDACTION-2026-11-10.v1',
      first_sequence: 1,
      last_sequence: 4,
      first_prev_hash: chain[0].prev_hash,
      head_hash: chain[3].event_hash,
      fact_count: 4,
      declared_total: 4,
      checkpoint: { id: cp.id, through_sequence: 4, head_hash: cp.head_hash },
      created_at: '2026-11-10T00:00:00.000Z',
    },
    testSign,
  );

  it('carries count, first/last sequence, head hash, checkpoint and signature', () => {
    expect(manifest).toMatchObject({
      fact_count: 4,
      first_sequence: 1,
      last_sequence: 4,
      head_hash: chain[3].event_hash,
      checkpoint: { id: 'cp-1', through_sequence: 4 },
      algorithm: 'sha256-canonical-json.v1',
    });
    expect(manifest.signature).toBe(testSign(manifest.digest));
    expect(auditManifestIntact(manifest, testVerify)).toBe(true);
  });

  it('detects a forged manifest head or count', () => {
    expect(
      auditManifestIntact(
        { ...manifest, head_hash: 'f'.repeat(64) },
        testVerify,
      ),
    ).toBe(false);
    const opts = {
      chainScope: TEST_TENANT,
      mode: 'ARTIFACT' as const,
      expectedFirstSequence: 1,
      expectedLastSequence: 4,
      expectedHeadHash: 'f'.repeat(64),
      verifySignature: testVerify,
    };
    expect(verifyAuditChain(chain, opts)).toMatchObject({
      status: 'BROKEN',
      break_class: 'MANIFEST_MISMATCH',
    });
  });

  it('rejects a fact from another chain scope spliced into the artifact', () => {
    const foreign = buildTestChain(4, '22222222-2222-4222-8222-222222222222');
    const spliced = [
      chain[0],
      { ...foreign[1], prev_hash: chain[0].event_hash },
      ...chain.slice(2),
    ];
    expect(
      verifyAuditChain(spliced, {
        chainScope: TEST_TENANT,
        mode: 'ARTIFACT',
        expectedFirstSequence: 1,
        verifySignature: testVerify,
      }),
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'INSERTION',
      sequence: 2,
    });
  });
});

/**
 * FR-004 platform chain: null-tenant facts carry the same integrity evidence
 * as tenant chains. The live verifier walks the platform chain in bounded
 * pages against the independently held (mirrored) checkpoint and detects
 * mutation, deletion, rollback and a forged checkpoint copy.
 */
describe('FR-004 platform chain integrity evidence', () => {
  type Row = Record<string, any>;
  const CREATED = '2026-11-10T00:00:00.000Z';

  function platformChain(count: number): Row[] {
    const rows: Row[] = [];
    let prev = AUDIT_GENESIS_HASH;
    for (let s = 1; s <= count; s += 1) {
      const base = factInput(s);
      const row: Row = {
        ...base,
        tenant_id: null,
        school_id: null,
        changes: { op: `platform-${s}` },
        ip_address: null,
        user_agent: null,
        ip_pseudonym: null,
        ua_class: null,
        created_at: new Date(base.created_at),
        chain_scope: 'platform',
        sequence: s,
        prev_hash: prev,
      };
      row.event_hash = computeAuditEventHash(
        prev,
        auditFactHashInput(row as never, s),
      );
      prev = row.event_hash;
      rows.push(row);
    }
    return rows;
  }

  function world(
    rows: Row[],
    headSequence = rows.length,
    checkpointThrough = rows.length,
  ) {
    const head = rows[headSequence - 1];
    const body = {
      chain_scope: 'platform',
      through_sequence: checkpointThrough,
      head_hash: rows[checkpointThrough - 1].event_hash,
      created_at: CREATED,
    };
    const signature = testSign(checkpointSigningPayload(body));
    const held = new Map([
      [
        `platform:${checkpointThrough}`,
        JSON.stringify({ ...body, signature, key_ref: 'k1' }),
      ],
    ]);
    const pages: unknown[][] = [];
    const prisma = {
      audit_chain_heads: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            last_sequence: BigInt(headSequence),
            last_hash: head.event_hash,
          }),
      },
      audit_chain_checkpoints: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'cp-p',
          chain_scope: 'platform',
          through_sequence: BigInt(checkpointThrough),
          head_hash: body.head_hash,
          created_at: new Date(CREATED),
          signature,
        }),
      },
      $queryRaw: jest.fn((s: TemplateStringsArray, ...v: unknown[]) => {
        pages.push([s.join('?'), ...v]);
        const [, , from, through, limit] = v as [
          unknown,
          string,
          number,
          number,
          number,
        ];
        return Promise.resolve(
          rows
            .filter((r) => r.sequence >= from && r.sequence <= through)
            .slice(0, limit),
        );
      }),
    };
    const signer = { keyRef: 'k1', sign: testSign, verify: testVerify };
    const mirror = {
      put: jest.fn(),
      get: jest.fn(
        async (scope: string, seq: number) =>
          held.get(`${scope}:${seq}`) ?? null,
      ),
    };
    return {
      prisma: prisma as unknown as PrismaService,
      raw: prisma,
      signer,
      mirror,
      held,
      pages,
    };
  }

  it('verifies an intact platform chain against the mirrored checkpoint with platform-only predicates', async () => {
    const w = world(platformChain(4));
    const out = await verifyPlatformLiveRange(
      w.prisma,
      w.signer,
      w.mirror,
      1,
      100,
    );
    expect(out.result).toMatchObject({ status: 'VERIFIED', fact_count: 4 });
    expect(out.range).toEqual({ from: 1, through: 4 });
    expect(w.raw.audit_chain_heads.findFirst.mock.calls[0][0].where).toEqual({
      chain_scope: 'platform',
      tenant_id: null,
    });
    expect(
      w.raw.audit_chain_checkpoints.findFirst.mock.calls[0][0].where,
    ).toEqual({ chain_scope: 'platform', tenant_id: null });
    expect(String(w.pages[0][0])).toContain('public.platform_audit_log');
    expect(String(w.pages[0][0])).toContain('chain_scope =');
    expect(w.pages[0][2]).toBe('platform');
  });

  it('detects a mutated platform fact at its sequence', async () => {
    const rows = platformChain(4);
    rows[2] = { ...rows[2], changes: { op: 'forged' } };
    const w = world(rows);
    const out = await verifyPlatformLiveRange(
      w.prisma,
      w.signer,
      w.mirror,
      1,
      100,
    );
    expect(out.result).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 3,
    });
  });

  it('detects deletion inside the range and a rollback behind the checkpoint', async () => {
    const rows = platformChain(5);
    const gap = world(rows.filter((r) => r.sequence !== 3));
    gap.raw.audit_chain_heads.findFirst.mockResolvedValue({
      last_sequence: BigInt(5),
      last_hash: rows[4].event_hash,
    });
    expect(
      (
        await verifyPlatformLiveRange(
          gap.prisma,
          gap.signer,
          gap.mirror,
          1,
          100,
        )
      ).result,
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'DELETION',
      sequence: 3,
    });
    const rolled = world(rows, 5, 5);
    rolled.raw.audit_chain_heads.findFirst.mockResolvedValue({
      last_sequence: BigInt(3),
      last_hash: rows[2].event_hash,
    });
    expect(
      (
        await verifyPlatformLiveRange(
          rolled.prisma,
          rolled.signer,
          rolled.mirror,
          1,
          100,
        )
      ).result,
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: 4,
    });
  });

  it('treats a missing or different independent checkpoint copy as CHECKPOINT_INVALID', async () => {
    const w = world(platformChain(3));
    w.held.clear();
    expect(
      (await verifyPlatformLiveRange(w.prisma, w.signer, w.mirror, 1, 100))
        .result,
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'CHECKPOINT_INVALID',
    });
  });
});
