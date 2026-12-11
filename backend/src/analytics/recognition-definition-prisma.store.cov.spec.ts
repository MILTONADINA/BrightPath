import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { RecognitionDefinitionPrismaStore } from './recognition-definition-prisma.store';

const scope = { tenantId: 't1', organizationId: 'o1' } as never;

function build() {
  const tx = {
    recognition_definitions: { create: jest.fn(), updateMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    recognition_definitions: { findFirst: jest.fn() },
  };
  return {
    tx,
    prisma,
    store: new RecognitionDefinitionPrismaStore(prisma as never),
  };
}
const draft = {
  code: 'C',
  versionNo: 1,
  criteria: { a: 1 },
  criteriaKind: 'K',
  audience: 'A',
  altText: 'alt',
  correctionRule: 'r',
  consentRef: 'cr',
  createdBy: 'u1',
  effectiveFrom: new Date('2026-01-01'),
  effectiveTo: null,
} as never;

describe('RecognitionDefinitionPrismaStore', () => {
  it('inserts definition and audit row in one transaction', async () => {
    const { tx, store } = build();
    await store.insertDefinition(scope, 'd1', draft);
    expect(
      tx.recognition_definitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      id: 'd1',
      tenant_id: 't1',
      organization_id: 'o1',
      approved_by: null,
      code: 'C',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'recognition.definition.create',
      school_id: 'o1',
      resource_id: 'd1',
    });
  });

  it('maps P2002 to CODE_IN_USE and rethrows others', async () => {
    const { tx, store } = build();
    tx.recognition_definitions.create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(
      store.insertDefinition(scope, 'd1', draft),
    ).rejects.toMatchObject({
      response: { code: 'RECOGNITION.DEFINITION.CODE_IN_USE' },
    });
    tx.recognition_definitions.create.mockRejectedValueOnce(new Error('boom'));
    await expect(store.insertDefinition(scope, 'd1', draft)).rejects.toThrow(
      'boom',
    );
    tx.recognition_definitions.create.mockRejectedValueOnce(null);
    await expect(store.insertDefinition(scope, 'd1', draft)).rejects.toBeNull();
  });

  it('findDefinition scopes and maps, or returns null', async () => {
    const { prisma, store } = build();
    prisma.recognition_definitions.findFirst.mockResolvedValueOnce(null);
    expect(await store.findDefinition(scope, 'd1')).toBeNull();
    const d = new Date('2026-02-02');
    prisma.recognition_definitions.findFirst.mockResolvedValueOnce({
      id: 'd1',
      created_by: 'u1',
      approved_by: 'u2',
      effective_from: d,
      effective_to: null,
      criteria_kind: 'K',
      alt_text: 'alt',
      consent_ref: 'cr',
    });
    expect(await store.findDefinition(scope, 'd1')).toEqual({
      id: 'd1',
      createdBy: 'u1',
      approvedBy: 'u2',
      effectiveFrom: d,
      effectiveTo: null,
      criteriaKind: 'K',
      altText: 'alt',
      consentRef: 'cr',
    });
    expect(prisma.recognition_definitions.findFirst).toHaveBeenLastCalledWith({
      where: { id: 'd1', tenant_id: 't1', organization_id: 'o1' },
    });
  });

  it('approveDefinition is compare-and-set and audits only on success', async () => {
    const { tx, store } = build();
    const now = new Date();
    tx.recognition_definitions.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await store.approveDefinition(scope, 'd1', 'u2', now)).toBe(false);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    tx.recognition_definitions.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await store.approveDefinition(scope, 'd1', 'u2', now)).toBe(true);
    expect(tx.recognition_definitions.updateMany).toHaveBeenLastCalledWith({
      where: {
        id: 'd1',
        tenant_id: 't1',
        organization_id: 'o1',
        approved_by: null,
      },
      data: { approved_by: 'u2', approved_at: now },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'recognition.definition.approved',
    );
  });
});
