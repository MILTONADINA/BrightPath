import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { RecognitionDefinitionPrismaStore } from './recognition-definition-prisma.store';

/**
 * FR-008 / features/feature-63 line 191: `recognition.definition.approved` is an
 * atomic audit event. The approval compare-and-set and its audit row commit in
 * one transaction. A lost compare-and-set writes no audit row.
 */
describe('FR-008 definition approval audit commits atomically', () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '70000000-0000-4000-8000-000000000001';
  const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };
  const DEFINITION = 'd1000000-0000-4000-8000-000000000001';
  const APPROVER = '40000000-0000-4000-8000-000000000002';
  const NOW = new Date('2026-11-10T10:00:00.000Z');

  function makePrisma(updatedCount: number) {
    const tx = {
      recognition_definitions: {
        updateMany: jest.fn().mockResolvedValue({ count: updatedCount }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
      recognition_definitions: { updateMany: jest.fn() },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    return { prisma, tx };
  }

  it('FR-008 approval writes recognition.definition.approved in the same transaction', async () => {
    const { prisma, tx } = makePrisma(1);
    const store = new RecognitionDefinitionPrismaStore(prisma as never);
    const approved = await store.approveDefinition(
      SCOPE,
      DEFINITION,
      APPROVER,
      NOW,
    );

    expect(approved).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.recognition_definitions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: DEFINITION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          approved_by: null,
        }),
        data: { approved_by: APPROVER, approved_at: NOW },
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: APPROVER,
        action: 'recognition.definition.approved',
        resource_type: 'recognition_definition',
        resource_id: DEFINITION,
        status: 'success',
      }),
    });
    expect(prisma.recognition_definitions.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-008 a second approval (compare-and-set lost) writes no audit row', async () => {
    const { prisma, tx } = makePrisma(0);
    const store = new RecognitionDefinitionPrismaStore(prisma as never);
    const approved = await store.approveDefinition(
      SCOPE,
      DEFINITION,
      APPROVER,
      NOW,
    );
    expect(approved).toBe(false);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
