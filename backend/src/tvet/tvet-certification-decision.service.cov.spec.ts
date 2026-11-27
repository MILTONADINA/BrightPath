import { NotFoundException } from '@nestjs/common';
import { TvetCertificationDecisionService } from './tvet-certification-decision.service';

describe('TvetCertificationDecisionService replay guards', () => {
  const ctx = {
    tenantId: 'tenant-1',
    organizationId: 'org-1',
    userId: 'user-1',
  };
  const dto = {
    organization_id: 'org-1',
    intent_id: 'idem-test-1',
    certification_rule_version_id: 'rule-1',
  };
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'asm-1',
    theory_result: 'met',
    practical_result: 'met',
    certification_rule_version_id: 'rule-1',
    certification_organization_id: 'org-1',
    certification_outcome: 'certified',
    certification_result_term: 'Competent',
    certification_missing_evidence: [],
    certification_decided_at: new Date('2026-03-01T00:00:00.000Z'),
    certification_intent_id: 'idem-test-1',
    competency_units: { program_id: 'prog-1' },
    ...over,
  });
  const mk = (assessment: unknown, rule: unknown = null) => {
    const ruleFind = jest.fn().mockResolvedValue(rule);
    const prisma = {
      competency_assessments: {
        findFirst: jest.fn().mockResolvedValue(assessment),
      },
      certification_rule_versions: { findFirst: ruleFind },
      $transaction: jest.fn(),
    };
    return {
      prisma,
      ruleFind,
      service: new TvetCertificationDecisionService(prisma as never),
    };
  };

  it('404s a replay when the stored decision belongs to another organisation', async () => {
    const m = mk(row({ certification_organization_id: 'org-other' }));
    await expect(
      m.service.record(ctx as never, 'asm-1', dto as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(m.ruleFind).not.toHaveBeenCalled();
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('404s a replay when the stored decision has no organisation recorded', async () => {
    const m = mk(row({ certification_organization_id: null }));
    await expect(
      m.service.record(ctx as never, 'asm-1', dto as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s a replay when the bound rule version is not visible in the leaf', async () => {
    const m = mk(row(), null);
    await expect(
      m.service.record(ctx as never, 'asm-1', dto as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(m.ruleFind.mock.calls[0][0].where).toEqual({
      id: 'rule-1',
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
    });
  });
});
