import {
  AUDIT_REDACTION_POLICY_VERSION,
  buildAuditExportManifest,
  auditManifestIntact,
  decideAuditDisclosure,
  redactAuditFactForExport,
  tombstoneSigningPayload,
  verifyAuditChain,
  type AuditChainVerifyOptions,
  type AuditDisclosureGrant,
  type ExportedAuditEntry,
} from './graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testCheckpoint,
  testSign,
  testVerify,
} from './graph-security-audit-test-chain.spec-helper';

const base = (
  over: Partial<AuditChainVerifyOptions> = {},
): AuditChainVerifyOptions => ({
  chainScope: TEST_TENANT,
  mode: 'ARTIFACT',
  expectedFirstSequence: 1,
  verifySignature: testVerify,
  ...over,
});

const grant = (
  over: Partial<AuditDisclosureGrant> = {},
): AuditDisclosureGrant => ({
  id: 'g-1',
  tenant_id: TEST_TENANT,
  grantee_id: 'support-1',
  requester_id: 'support-1',
  approver_id: 'owner-1',
  purpose: 'INCIDENT_INVESTIGATION',
  approved_at: new Date('2026-11-10T00:00:00Z'),
  expires_at: new Date('2026-11-10T01:00:00Z'),
  revoked_at: null,
  ...over,
});
const NOW = new Date('2026-11-10T00:30:00Z');
const support = {
  userId: 'support-1',
  tenantId: null,
  roles: ['platform_admin'],
  impersonating: false,
};

describe('securityAuditPolicy', () => {
  describe('eight-case tamper matrix (SC-002)', () => {
    const chain = buildTestChain(6);
    const cp = testCheckpoint(chain);
    const cases: Array<
      [
        string,
        () => ExportedAuditEntry[],
        Partial<AuditChainVerifyOptions>,
        string,
      ]
    > = [
      [
        'mutate',
        () => chain.map((f, i) => (i === 2 ? { ...f, action: 'DELETE' } : f)),
        {},
        'MUTATION',
      ],
      ['delete', () => chain.filter((_, i) => i !== 3), {}, 'DELETION'],
      [
        'insert',
        () => [...chain.slice(0, 2), { ...chain[2] }, ...chain.slice(2)],
        {},
        'INSERTION',
      ],
      [
        'reorder',
        () => [chain[0], chain[2], chain[1], ...chain.slice(3)],
        {},
        'REORDER',
      ],
      [
        'truncate tail',
        () => chain.slice(0, 4),
        { expectedLastSequence: 6 },
        'TRUNCATION_TAIL',
      ],
      ['truncate head', () => chain.slice(2), {}, 'TRUNCATION_HEAD'],
      [
        'rollback to older backup',
        () => chain.slice(0, 4),
        { mode: 'LIVE', checkpoint: cp },
        'ROLLBACK',
      ],
      [
        'corrupt checkpoint',
        () => chain,
        { checkpoint: { ...cp, head_hash: 'f'.repeat(64) } },
        'CHECKPOINT_INVALID',
      ],
    ];
    it.each(cases)(
      '%s is detected and never yields a clean result',
      (_name, entries, opts, cls) => {
        const result = verifyAuditChain(entries(), base(opts));
        expect(result.status).toBe('BROKEN');
        expect(result).toMatchObject({ break_class: cls });
      },
    );

    it('an intact chain and checkpoint verify', () => {
      expect(
        verifyAuditChain(chain, base({ checkpoint: cp, mode: 'LIVE' })),
      ).toEqual({
        status: 'VERIFIED',
        fact_count: 6,
        head_hash: chain[5].event_hash,
      });
    });

    it('a signed policy tombstone distinguishes purge from head truncation', () => {
      const stone = {
        from_sequence: 1,
        to_sequence: 2,
        last_hash: chain[1].event_hash,
      };
      const tombstones = [
        {
          ...stone,
          signature: testSign(tombstoneSigningPayload(TEST_TENANT, stone)),
        },
      ];
      expect(
        verifyAuditChain(chain.slice(2), base({ tombstones })).status,
      ).toBe('VERIFIED');
    });
  });

  it('BP-AUDIT-EXPORT-AC-001 Audit evidence snapshot verifies integrity and detects alteration or truncation across restore', () => {
    const chain = buildTestChain(5);
    const cp = testCheckpoint(chain);
    const manifest = buildAuditExportManifest(
      {
        snapshot_id: 'snap-1',
        chain_scope: TEST_TENANT,
        tenant_id: TEST_TENANT,
        organization_id: null,
        purpose: 'LEGAL_HOLD',
        window_start: '2026-11-01T00:00:00.000Z',
        window_end: '2026-11-02T00:00:00.000Z',
        upper_sequence: 5,
        policy_version: AUDIT_REDACTION_POLICY_VERSION,
        first_sequence: 1,
        last_sequence: 5,
        first_prev_hash: chain[0].prev_hash,
        head_hash: chain[4].event_hash,
        fact_count: 5,
        declared_total: 5,
        checkpoint: { id: cp.id, through_sequence: 5, head_hash: cp.head_hash },
        created_at: '2026-11-10T00:00:00.000Z',
      },
      testSign,
    );
    expect(manifest.completeness).toBe('COMPLETE');
    expect(manifest.policy_version).toBe(AUDIT_REDACTION_POLICY_VERSION);
    expect(auditManifestIntact(manifest, testVerify)).toBe(true);
    const opts = base({
      expectedLastSequence: 5,
      expectedHeadHash: manifest.head_hash ?? undefined,
      checkpoint: cp,
    });
    // Before alteration and after a restore that preserved the chain.
    expect(verifyAuditChain(chain, opts).status).toBe('VERIFIED');
    expect(
      verifyAuditChain(
        chain.map((f) => ({ ...f })),
        { ...opts, mode: 'LIVE' },
      ).status,
    ).toBe('VERIFIED');
    // Altered fact and truncated tail fail with the first break.
    const altered = chain.map((f, i) =>
      i === 1 ? { ...f, resource_type: 'other' } : f,
    );
    expect(verifyAuditChain(altered, opts)).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 2,
    });
    expect(verifyAuditChain(chain.slice(0, 3), opts)).toMatchObject({
      status: 'BROKEN',
      break_class: 'TRUNCATION_TAIL',
      sequence: 4,
    });
    // A partial (capped) cohort is labelled, never complete.
    const partial = buildAuditExportManifest(
      { ...manifest, declared_total: 9 },
      testSign,
    );
    expect(partial.completeness).toBe('PARTIAL');
    expect(
      auditManifestIntact({ ...manifest, fact_count: 4 }, testVerify),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0432-R02-AC-001 A mutated audit event is detected and unauthorized support read and export are denied without leakage', () => {
    const chain = buildTestChain(3);
    const mutated = chain.map((f, i) =>
      i === 0 ? { ...f, user_id: null } : f,
    );
    expect(verifyAuditChain(mutated, base())).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 1,
    });
    for (const operation of ['READ', 'EXPORT'] as const) {
      const denied = decideAuditDisclosure({
        principal: support,
        operation,
        targetTenantId: TEST_TENANT,
        capabilityHeld: true,
        grant: null,
        now: NOW,
      });
      expect(denied).toEqual({ allowed: false });
      expect(JSON.stringify(denied)).not.toMatch(
        /invoice|UPDATE|count|11111111/,
      );
    }
  });

  describe('disclosure authorization', () => {
    const decide = (over: Record<string, unknown> = {}) =>
      decideAuditDisclosure({
        principal: support,
        operation: 'READ',
        targetTenantId: TEST_TENANT,
        capabilityHeld: false,
        grant: grant({ requester_id: 'ops-2' }),
        now: NOW,
        ...over,
      });
    it('allows support READ only under a usable two-person grant', () => {
      expect(decide()).toEqual({
        allowed: true,
        basis: 'EXCEPTIONAL_GRANT',
        grantId: 'g-1',
      });
      expect(decide({ grant: grant({ approver_id: 'support-1' }) })).toEqual({
        allowed: false,
      });
      expect(decide({ grant: grant({ requester_id: 'owner-1' }) })).toEqual({
        allowed: false,
      });
      expect(decide({ grant: grant({ revoked_at: NOW }) })).toEqual({
        allowed: false,
      });
      expect(decide({ grant: grant({ expires_at: NOW }) })).toEqual({
        allowed: false,
      });
      expect(decide({ grant: grant({ tenant_id: 'x' }) })).toEqual({
        allowed: false,
      });
    });
    it('treats an impersonation session as a support principal', () => {
      const imp = {
        userId: 'u',
        tenantId: TEST_TENANT,
        roles: ['admin'],
        impersonating: true,
      };
      expect(decide({ principal: imp, grant: null })).toEqual({
        allowed: false,
      });
    });
    it('tenant principals read their own tenant; export needs the capability', () => {
      const admin = {
        userId: 'a',
        tenantId: TEST_TENANT,
        roles: ['admin'],
        impersonating: false,
      };
      expect(decide({ principal: admin, grant: null })).toMatchObject({
        allowed: true,
        basis: 'TENANT_PRINCIPAL',
      });
      expect(decide({ principal: admin, operation: 'EXPORT' })).toEqual({
        allowed: false,
      });
      expect(
        decide({ principal: admin, operation: 'EXPORT', capabilityHeld: true }),
      ).toMatchObject({ basis: 'CAPABILITY' });
      expect(decide({ principal: admin, targetTenantId: 'other' })).toEqual({
        allowed: false,
      });
      expect(decide({ principal: admin, targetTenantId: null })).toEqual({
        allowed: false,
      });
    });
  });

  it('redacts raw IP, user agent and payload while keeping the fact verifiable', () => {
    const fact = redactAuditFactForExport({
      id: 'f-1',
      tenant_id: TEST_TENANT,
      school_id: null,
      user_id: null,
      action: 'READ',
      resource_type: 'student',
      resource_id: null,
      status: 'success',
      fact_class: 'AUTHORITATIVE',
      catalogue_operation_id: null,
      intent_id: null,
      outcome_version: null,
      correction_of: null,
      changes: { secret: 'token-abc' },
      ip_address: '198.51.100.23',
      user_agent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120',
      created_at: new Date('2026-11-01T00:00:00Z'),
      sequence: 1,
      prev_hash: '0'.repeat(64),
      event_hash: 'a'.repeat(64),
    });
    const text = JSON.stringify(fact);
    expect(text).not.toContain('198.51.100.23');
    expect(text).not.toContain('token-abc');
    expect(text).not.toContain('Mozilla');
    expect(fact.ip_pseudonym).toBe('198.51.100.0/24');
    expect(fact.ua_class).toBe('DESKTOP_BROWSER');
  });
});
