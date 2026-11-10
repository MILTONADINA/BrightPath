import { Logger } from '@nestjs/common';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { verifyAuditChain } from '../common/graph-security-audit-policy-helper';
import { TEST_TENANT, buildTestChain, testVerify } from '../common/graph-security-audit-test-chain.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-008: a mutated retained event is detected by the chain, raises a
 * page-level alert at threshold one and is recorded append-only, so a later
 * export cannot hide it. The alert carries no payload.
 */
describe('FR-008 tamper detection raises an alert', () => {
  it('detects the mutation, records the break and pages without payload', async () => {
    const chain = buildTestChain(4);
    const tampered = chain.map((f, i) => (i === 2 ? { ...f, resource_id: null } : f));
    const result = verifyAuditChain(tampered, {
      chainScope: TEST_TENANT,
      mode: 'LIVE',
      expectedFirstSequence: 1,
      verifySignature: testVerify,
    });
    expect(result).toMatchObject({ status: 'BROKEN', break_class: 'MUTATION', sequence: 3 });

    const create = jest.fn().mockResolvedValue({ id: 'run-1' });
    const service = new AuditIntegrityAlertService({
      audit_verification_runs: { create },
    } as unknown as PrismaService);
    const errors = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    await service.recordRun(TEST_TENANT, 'SCHEDULED', { from: 1, through: 4 }, result);
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({ result: 'BROKEN', break_class: 'MUTATION', break_sequence: BigInt(3) });
    expect(data.alerted_at).toBeInstanceOf(Date);
    const line = String(errors.mock.calls[0][0]);
    expect(line).toContain('"alert":"PAGE"');
    expect(line).not.toContain('invoice');
    expect(line).not.toContain('UPDATE');
    errors.mockRestore();
  });

  it('records a clean run without alerting', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'run-2' });
    const service = new AuditIntegrityAlertService({
      audit_verification_runs: { create },
    } as unknown as PrismaService);
    await service.recordRun(TEST_TENANT, 'EXPORT', { from: 1, through: 1 }, {
      status: 'VERIFIED',
      fact_count: 1,
      head_hash: 'h',
    });
    expect(create.mock.calls[0][0].data).toMatchObject({ result: 'VERIFIED', break_class: null, alerted_at: null });
  });
});
