/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_row_effects @ 20260904180000_durable_bulk_import_jobs.sql
 */
import { DurableEffectReconciliationRequired } from '../common/durable-effect-reconciliation.error';
import { PendingMigrationException } from '../common/pending-schema.helper';
import {
  claimStudentBulkImportEffect,
  reconcileStudentBulkImportEffect,
  type StudentBulkImportEffectIdentity,
} from './student-bulk-import-effect.helper';

const identity: StudentBulkImportEffectIdentity = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  jobId: '33333333-3333-4333-8333-333333333333',
  rowIndex: 4,
  sourceRow: 9,
  intentFingerprint: 'f'.repeat(64),
};

describe('student bulk-import effect receipts [PENDING MIGRATION — NOT DEPLOYED: bulk_import_row_effects]', () => {
  const findUnique = jest.fn();
  const create = jest.fn();
  const findStudent = jest.fn();
  const tx = {
    bulk_import_row_effects: { findUnique, create },
    students: { findFirst: findStudent },
  } as never;

  beforeEach(() => jest.clearAllMocks());

  it('reconciles only an exact immutable receipt and its tenant-scoped effect', async () => {
    findUnique.mockResolvedValue({
      ...identity,
      tenant_id: identity.tenantId,
      organization_id: identity.organizationId,
      job_id: identity.jobId,
      row_index: identity.rowIndex,
      source_row: identity.sourceRow,
      entity_type: 'students',
      intent_fingerprint: identity.intentFingerprint,
      effect_id: '44444444-4444-4444-8444-444444444444',
    });
    findStudent.mockResolvedValue({
      id: '44444444-4444-4444-8444-444444444444',
    });

    await expect(
      reconcileStudentBulkImportEffect(tx, identity),
    ).resolves.toEqual({ id: '44444444-4444-4444-8444-444444444444' });
    expect(findStudent).toHaveBeenCalledWith({
      where: {
        id: '44444444-4444-4444-8444-444444444444',
        tenant_id: identity.tenantId,
        organization_id: identity.organizationId,
      },
    });
  });

  it('fails closed when the same job row is replayed with different full intent', async () => {
    findUnique.mockResolvedValue({
      tenant_id: identity.tenantId,
      organization_id: identity.organizationId,
      job_id: identity.jobId,
      row_index: identity.rowIndex,
      source_row: identity.sourceRow,
      entity_type: 'students',
      intent_fingerprint: 'x'.repeat(64),
      effect_id: '44444444-4444-4444-8444-444444444444',
    });

    await expect(
      reconcileStudentBulkImportEffect(tx, identity),
    ).rejects.toBeInstanceOf(DurableEffectReconciliationRequired);
    expect(findStudent).not.toHaveBeenCalled();
  });

  it('claims the immutable row identity before creating the student effect', async () => {
    await claimStudentBulkImportEffect(
      tx,
      identity,
      '44444444-4444-4444-8444-444444444444',
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        tenant_id: identity.tenantId,
        organization_id: identity.organizationId,
        job_id: identity.jobId,
        row_index: identity.rowIndex,
        source_row: identity.sourceRow,
        entity_type: 'students',
        intent_fingerprint: identity.intentFingerprint,
        effect_id: '44444444-4444-4444-8444-444444444444',
      },
    });
  });

  it('fails closed before claiming success when the receipt table is absent', async () => {
    create.mockRejectedValue(
      Object.assign(new Error('missing effect receipt table'), {
        code: 'P2021',
      }),
    );

    const failure = await claimStudentBulkImportEffect(
      tx,
      identity,
      '44444444-4444-4444-8444-444444444444',
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(PendingMigrationException);
    expect(failure).toMatchObject({
      feature: 'Student bulk-import effect receipts',
      migration: '20260904180000_durable_bulk_import_jobs.sql',
    });
    expect((failure as PendingMigrationException).getStatus()).toBe(503);
  });
});
