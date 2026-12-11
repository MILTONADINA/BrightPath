import { auditFactsFake } from './testing/audit-facts.spec-helper';
import { writeAuditWithFact } from './audit-legacy-with-fact.helper';

/**
 * Feature 15 FR-002/FR-003 rollout step 2: the shared writer keeps the legacy
 * row and appends the chained fact on the same transaction client, ids only.
 */
const data = {
  tenant_id: 'tenant-1',
  school_id: 'school-1',
  user_id: 'user-1',
  action: 'research.progress_rule.created',
  resource_type: 'research_progress_rule',
  resource_id: 'rule-1',
  changes: { frequency_days: 30, note: 'private reason text' },
  status: 'success',
};

function tx() {
  return {
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'log-1' }) },
    ...auditFactsFake(),
  };
}

describe('writeAuditWithFact', () => {
  it('writes the legacy row unchanged and one chained MUTATION fact with ids only', async () => {
    const t = tx();
    await expect(writeAuditWithFact(t as never, { data })).resolves.toEqual({
      id: 'log-1',
    });
    expect(t.audit_logs.create).toHaveBeenCalledWith({ data });
    expect(t.$executeRaw).toHaveBeenCalledTimes(1);
    expect(t.audit_facts.create).toHaveBeenCalledTimes(1);
    const fact = t.audit_facts.create.mock.calls[0][0].data;
    expect(fact).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: 'school-1',
      fact_class: 'MUTATION',
      catalogue_operation_id: 'research.progress_rule.created',
      principal_type: 'USER',
      principal_id: 'user-1',
      target_ref: 'research_progress_rule:rule-1',
    });
    const text = JSON.stringify(fact, (_k, v: unknown) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    expect(text).not.toContain('private reason text');
    expect(text).not.toContain('frequency_days');
  });

  it('fails closed with AUDIT_WRITE_FAILED when the fact cannot be appended', async () => {
    const t = tx();
    t.audit_facts.create.mockRejectedValueOnce(new Error('fact down'));
    await expect(
      writeAuditWithFact(t as never, { data }),
    ).rejects.toMatchObject({ code: 'AUDIT.WRITE.FAILED' });
  });
});
