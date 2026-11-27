import { verifyAuditChain } from '../common/graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testCheckpoint,
  testVerify,
} from '../common/graph-security-audit-test-chain.spec-helper';
import { decideAuditDisclosure } from '../common/graph-security-audit-disclosure.helper';

/**
 * Row-named anchors for US-78.1 and US-78.2. The full Gherkin scenarios are
 * in common/graph-security-audit-acceptance.spec.ts (BP-AUDIT-EXPORT-AC-001,
 * BP-BLUEPRINT-0432-R02-AC-001). The "restore" here is a re-read copy of the
 * chained rows; a real dump/restore simulation belongs to the Docker battery.
 */
describe('US-78.1 verifiable audit evidence snapshot', () => {
  it('verifies before and after a restore and names the first break after truncation', () => {
    const chain = buildTestChain(5);
    const cp = testCheckpoint(chain);
    const opts = {
      chainScope: TEST_TENANT,
      mode: 'LIVE' as const,
      expectedFirstSequence: 1,
      checkpoint: cp,
      verifySignature: testVerify,
    };
    expect(verifyAuditChain(chain, opts).status).toBe('VERIFIED');
    expect(verifyAuditChain(structuredClone(chain), opts).status).toBe(
      'VERIFIED',
    );
    expect(verifyAuditChain(chain.slice(0, 3), opts)).toMatchObject({
      break_class: 'ROLLBACK',
      sequence: 4,
    });
  });
});

describe('US-78.2 tampering is detected and support disclosure is denied', () => {
  it('detects a mutated retained event and denies an ungranted support principal', () => {
    const chain = buildTestChain(3);
    chain[2] = { ...chain[2], status: 'failure' };
    expect(
      verifyAuditChain(chain, {
        chainScope: TEST_TENANT,
        mode: 'LIVE',
        expectedFirstSequence: 1,
        verifySignature: testVerify,
      }),
    ).toMatchObject({ status: 'BROKEN', break_class: 'MUTATION', sequence: 3 });
    const decision = decideAuditDisclosure({
      principal: {
        userId: 'ops',
        tenantId: null,
        roles: ['vendor'],
        impersonating: false,
      },
      operation: 'READ',
      targetTenantId: TEST_TENANT,
      capabilityHeld: true,
      grant: null,
      now: new Date(),
    });
    expect(decision).toEqual({ allowed: false });
  });
});
