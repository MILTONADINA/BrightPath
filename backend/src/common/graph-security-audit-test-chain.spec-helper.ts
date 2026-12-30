import {
  AUDIT_GENESIS_HASH,
  changesDigest,
  checkpointSigningPayload,
  computeAuditEventHash,
  type AuditCheckpointRef,
  type AuditFactHashInput,
  type ChainedAuditFact,
} from './graph-security-audit-policy-helper';
import { createHmac } from 'crypto';

/** Deterministic test vectors for the feature 78 chain (no live keys). */
export const TEST_TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const TEST_KEY = Buffer.from('feature-78-test-vector-key', 'utf8');

export function testSign(payload: string): string {
  return createHmac('sha256', TEST_KEY).update(payload, 'utf8').digest('hex');
}

export function testVerify(payload: string, signature: string): boolean {
  return testSign(payload) === signature;
}

export function factInput(
  sequence: number,
  tenantId = TEST_TENANT,
): AuditFactHashInput {
  const id = `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
  return {
    id,
    chain_scope: tenantId,
    sequence,
    tenant_id: tenantId,
    school_id: '33333333-3333-4333-8333-333333333333',
    user_id: '44444444-4444-4444-8444-444444444444',
    action: 'UPDATE',
    resource_type: 'invoice',
    resource_id: '55555555-5555-4555-8555-555555555555',
    status: 'success',
    fact_class: 'AUTHORITATIVE',
    catalogue_operation_id: 'BP-FINANCE-INVOICE-UPDATE-001',
    intent_id: null,
    outcome_version: 1,
    correction_of: null,
    ip_pseudonym: '203.0.113.0/24',
    ua_class: 'DESKTOP_BROWSER',
    changes_digest: changesDigest(id, { amount: String(sequence) }),
    created_at: new Date(Date.UTC(2026, 10, 1, 0, sequence)).toISOString(),
  };
}

export function buildTestChain(
  count: number,
  tenantId = TEST_TENANT,
): ChainedAuditFact[] {
  const chain: ChainedAuditFact[] = [];
  let prev = AUDIT_GENESIS_HASH;
  for (let s = 1; s <= count; s += 1) {
    const input = factInput(s, tenantId);
    const event_hash = computeAuditEventHash(prev, input);
    chain.push({ ...input, prev_hash: prev, event_hash });
    prev = event_hash;
  }
  return chain;
}

export function testCheckpoint(
  chain: ChainedAuditFact[],
  through = chain.length,
): AuditCheckpointRef {
  const body = {
    chain_scope: chain[0].chain_scope,
    through_sequence: through,
    head_hash: chain[through - 1].event_hash,
    created_at: '2026-11-10T00:00:00.000Z',
  };
  return {
    id: 'cp-1',
    ...body,
    signature: testSign(checkpointSigningPayload(body)),
  };
}
