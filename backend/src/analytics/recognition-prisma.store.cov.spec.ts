import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { RecognitionPrismaStore } from './recognition-prisma.store';

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
const award = {
  id: 'award-1',
  tenant_id: 'tenant-1',
  organization_id: 'school-1',
  definition_id: 'def-1',
  student_id: 'stu-1',
  version_no: 2,
  supersedes_id: 'award-0',
  intent_id: 'idem-test-1',
  state: 'CORRECTED',
  created_by: 'actor-1',
};

function p2002(target: unknown) {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });
}

describe('RecognitionPrismaStore', () => {
  const row = {
    id: 'def-1',
    created_by: 'creator',
    approved_by: 'approver',
    alt_text: 'alt',
    consent_ref: 'consent',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    criteria_kind: 'milestone',
  };

  function storeWith(prisma: Record<string, unknown>) {
    return new RecognitionPrismaStore(prisma as never);
  }

  it('maps a definition and returns null when the leaf has none', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null);
    const store = storeWith({ recognition_definitions: { findFirst } });
    await expect(store.findDefinition(scope, 'def-1')).resolves.toMatchObject({
      id: 'def-1',
      createdBy: 'creator',
      criteriaKind: 'milestone',
    });
    await expect(store.findDefinition(scope, 'missing')).resolves.toBeNull();
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'missing',
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
      },
    });
  });

  it('maps CORRECTED and PUBLISHED awards and misses', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(award)
      .mockResolvedValueOnce({ ...award, state: 'PUBLISHED' })
      .mockResolvedValueOnce(null);
    const store = storeWith({ recognition_awards: { findFirst } });
    await expect(
      store.findAwardByIntent(scope, 'idem-test-1'),
    ).resolves.toMatchObject({
      state: 'CORRECTED',
      supersedesId: 'award-0',
    });
    await expect(store.findAward(scope, 'award-1')).resolves.toMatchObject({
      state: 'PUBLISHED',
    });
    await expect(
      store.findLatestAward(scope, 'stu-1', 'def-1'),
    ).resolves.toBeNull();
    expect(findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        student_id: 'stu-1',
        definition_id: 'def-1',
      },
      orderBy: { version_no: 'desc' },
    });
  });

  it('reports consent as never current', async () => {
    const store = storeWith({});
    await expect(store.isConsentCurrent()).resolves.toBe(false);
  });

  it('writes the award, audience and audit in one transaction', async () => {
    const tx = {
      recognition_awards: { create: jest.fn() },
      recognition_audience_history: { create: jest.fn() },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const store = storeWith(prisma);
    const mapped = {
      id: 'award-1',
      tenantId: 'tenant-1',
      organizationId: 'school-1',
      definitionId: 'def-1',
      studentId: 'stu-1',
      versionNo: 1,
      supersedesId: null,
      intentId: 'idem-test-1',
      state: 'PUBLISHED' as const,
      createdBy: 'actor-1',
    };
    const when = new Date('2026-02-01T00:00:00Z');
    await store.insertAwardVersion(scope, mapped, when, 'award published');
    expect(tx.recognition_awards.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        intent_id: 'idem-test-1',
      }),
    });
    expect(tx.recognition_audience_history.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        audience: 'learner_and_authorised_staff',
        permitted_from: when,
      }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        school_id: 'school-1',
        action: 'recognition.award.version',
        resource_id: 'award-1',
      }),
    });
  });

  it('turns an intent unique violation into INTENT_ALREADY_RECORDED and rethrows the rest', async () => {
    const run = (error: unknown) => {
      const prisma = { $transaction: jest.fn().mockRejectedValue(error) };
      return storeWith(prisma).insertAwardVersion(
        scope,
        {
          id: 'award-1',
          tenantId: 'tenant-1',
          organizationId: 'school-1',
          definitionId: 'def-1',
          studentId: 'stu-1',
          versionNo: 1,
          supersedesId: null,
          intentId: 'idem-test-1',
          state: 'PUBLISHED',
          createdBy: 'actor-1',
        },
        new Date(),
        'reason',
      );
    };
    await expect(run(p2002('recognition_awards_intent_key'))).rejects.toThrow(
      'INTENT_ALREADY_RECORDED',
    );
    await expect(run(p2002('intent_id'))).rejects.toThrow(
      'INTENT_ALREADY_RECORDED',
    );
    await expect(run(p2002(['tenant_id', 'intent_id']))).rejects.toThrow(
      'INTENT_ALREADY_RECORDED',
    );
    await expect(run(p2002(['tenant_id']))).rejects.toThrow(
      Prisma.PrismaClientKnownRequestError,
    );
    await expect(run(p2002(undefined))).rejects.toThrow(
      Prisma.PrismaClientKnownRequestError,
    );
    await expect(
      run(
        new Prisma.PrismaClientKnownRequestError('other', {
          code: 'P2003',
          clientVersion: 'test',
        }),
      ),
    ).rejects.toThrow(Prisma.PrismaClientKnownRequestError);
    await expect(run(null)).rejects.toBeNull();
    await expect(run(new Error('db down'))).rejects.toThrow('db down');
  });
});
