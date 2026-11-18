import { readFileSync } from 'fs';
import { join } from 'path';
import {
  appendPlatformOperatorAuditFact,
  deletePlatformAuditFact,
  PlatformAuditAppendOnlyError,
  PlatformAuditPrincipalError,
  updatePlatformAuditFact,
} from './audit-platform-chain.helper';
import {
  AUDIT_GENESIS_HASH,
  changesDigest,
  computeAuditEventHash,
} from '../common/graph-security-audit-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-004 / FR-007: platform-operator facts append onto platform_audit_log
 * with the same hash seal as tenant audit_logs. Update and delete are refused.
 * A tenant principal cannot write the table.
 */
const MIGRATION = join(
  __dirname,
  '../../../supabase/migrations/20261117190000_platform_audit_log.sql',
);

function appendTx(lastSequence: number, lastHash: string) {
  const raw: { sql: string }[] = [];
  const created = {
    id: 'plat-1',
    school_id: null,
    user_id: 'op-1',
    action: 'CREATE',
    resource_type: 'tenant',
    resource_id: null,
    status: 'success',
    fact_class: 'AUTHORITATIVE',
    catalogue_operation_id: 'platform.tenant.suspend',
    intent_id: null,
    outcome_version: 1,
    correction_of: null,
    changes: { op: 'suspend' },
    ip_address: null,
    user_agent: null,
    ip_pseudonym: null,
    ua_class: null,
    created_at: new Date('2026-11-17T00:00:00.000Z'),
  };
  const tx = {
    raw,
    $executeRaw: jest.fn((s: TemplateStringsArray) => {
      raw.push({ sql: s.join('?') });
      return Promise.resolve(1);
    }),
    $queryRaw: jest.fn((s: TemplateStringsArray) => {
      raw.push({ sql: s.join('?') });
      if (s.join('?').includes('FOR UPDATE')) {
        return Promise.resolve([{ last_sequence: BigInt(lastSequence), last_hash: lastHash }]);
      }
      return Promise.resolve([]);
    }),
    platform_audit_log: {
      create: jest.fn().mockResolvedValue(created),
      update: jest.fn(),
      delete: jest.fn(),
    },
    audit_logs: { create: jest.fn() },
    audit_chain_heads: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
  const prisma = { $transaction: (fn: (t: unknown) => unknown) => fn(tx) };
  return { tx, prisma: prisma as unknown as PrismaService, created };
}

const input = {
  principalType: 'PLATFORM_OPERATOR',
  userId: 'op-1',
  action: 'CREATE',
  resourceType: 'tenant',
  status: 'success',
  changes: { op: 'suspend' },
  catalogueOperationId: 'platform.tenant.suspend',
  outcomeVersion: 1,
};

describe('FR-004 / FR-007 platform audit log', () => {
  it('FR-007 appends a sealed platform-operator fact and links the hash chain', async () => {
    const { tx, prisma, created } = appendTx(0, AUDIT_GENESIS_HASH);
    const out = await appendPlatformOperatorAuditFact(prisma, input);
    expect(out.sequence).toBe(1);
    expect(out.id).toBe('plat-1');
    const expected = computeAuditEventHash(AUDIT_GENESIS_HASH, {
      id: created.id,
      chain_scope: 'platform',
      sequence: 1,
      tenant_id: null,
      school_id: null,
      user_id: 'op-1',
      action: 'CREATE',
      resource_type: 'tenant',
      resource_id: null,
      status: 'success',
      fact_class: 'AUTHORITATIVE',
      catalogue_operation_id: 'platform.tenant.suspend',
      intent_id: null,
      outcome_version: 1,
      correction_of: null,
      ip_pseudonym: null,
      ua_class: null,
      changes_digest: changesDigest(created.id, created.changes),
      created_at: created.created_at.toISOString(),
    });
    expect(out.event_hash).toBe(expected);
    expect(tx.raw.some((c) => c.sql.includes('UPDATE public.platform_audit_log'))).toBe(true);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    expect(tx.platform_audit_log.create.mock.calls[0][0].data.principal_type).toBe('PLATFORM_OPERATOR');
    expect(tx.audit_chain_heads.updateMany.mock.calls[0][0].data.last_hash).toBe(expected);
  });

  it('FR-004 the migration seals with the tenant hash columns and refuses update and delete', () => {
    const sql = readFileSync(MIGRATION, 'utf8');
    expect(sql).toContain('CONTROL_PLANE');
    expect(sql).toContain('CLAUDE.md rule 5');
    const table = sql.slice(sql.indexOf('CREATE TABLE'), sql.indexOf('COMMENT ON TABLE'));
    expect(table).not.toContain('tenant_id');
    expect(sql).toContain('prev_hash');
    expect(sql).toContain('event_hash');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('REVOKE ALL ON TABLE public.platform_audit_log FROM anon');
    expect(sql).toContain('REVOKE ALL ON TABLE public.platform_audit_log FROM authenticated');
    expect(sql).toContain('BEFORE UPDATE OR DELETE');
    expect(sql).toContain('platform audit facts are append-only');
  });

  it('FR-007 update and delete are refused at the service layer', () => {
    expect(() => updatePlatformAuditFact()).toThrow(PlatformAuditAppendOnlyError);
    expect(() => deletePlatformAuditFact()).toThrow(PlatformAuditAppendOnlyError);
  });

  it('OP-RLS-SCHOOL platform facts never carry a school, even if a caller smuggles one', async () => {
    const { tx, prisma } = appendTx(0, AUDIT_GENESIS_HASH);
    await appendPlatformOperatorAuditFact(prisma, {
      ...input,
      schoolId: '20000000-0000-4000-8000-000000000001',
    } as typeof input);
    expect(tx.platform_audit_log.create.mock.calls[0][0].data.school_id).toBeNull();
  });

  it('FR-007 a tenant principal cannot write platform_audit_log', async () => {
    const { tx, prisma } = appendTx(0, AUDIT_GENESIS_HASH);
    await expect(
      appendPlatformOperatorAuditFact(prisma, { ...input, principalType: 'USER' }),
    ).rejects.toBeInstanceOf(PlatformAuditPrincipalError);
    expect(tx.platform_audit_log.create).not.toHaveBeenCalled();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
