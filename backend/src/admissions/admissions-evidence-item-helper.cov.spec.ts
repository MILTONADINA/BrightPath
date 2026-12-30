import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ADMISSIONS_EVIDENCE_MAX_BYTES } from './dto/evidence-item.dto';
import { ExecutionContext } from '@nestjs/common';
import {
  AdmissionsEvidenceItemReleaseGuard,
  assertEvidenceFileAllowed,
  assertReceivable,
  commitReceipt,
  intentReused,
  loadOpenRequest,
  NoAdmissionsEvidenceCustody,
} from './admissions-evidence-item-helper';

const at = {
  tenantId: 'tenant-1',
  organizationId: 'org-1',
  applicationId: 'app-1',
};

describe('admissions evidence item edges', () => {
  it('rejects a document larger than the evidence limit', () => {
    expect(() =>
      assertEvidenceFileAllowed(
        'application/pdf',
        ADMISSIONS_EVIDENCE_MAX_BYTES + 1,
      ),
    ).toThrow(DomainException);
    try {
      assertEvidenceFileAllowed(
        'application/pdf',
        ADMISSIONS_EVIDENCE_MAX_BYTES + 1,
      );
    } catch (error) {
      expect((error as DomainException).code).toBe(
        ErrorCode.FILE_SIZE_EXCEEDED,
      );
    }
  });

  it('refuses evidence when the application is closed or criteria are missing', async () => {
    const closed = {
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'OFFERED' }),
      },
    };
    await expect(
      loadOpenRequest(closed as never, at, 'req-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    });

    const open = {
      admission_applications: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'app-1', state: 'SUBMITTED' }),
      },
      admission_evidence_requests: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'req-1', purpose: 'birth_record' }),
      },
      admission_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      loadOpenRequest(open as never, at, 'req-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
    });
    expect(open.admission_evidence_requests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          id: 'req-1',
        }),
      }),
    );
  });

  it('conflicts when the reserved receipt was already claimed', async () => {
    const tx = {
      admission_evidence_items: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      commitReceipt(
        tx as never,
        {} as never,
        at,
        { id: 'item-1', item_version: 1 } as never,
        {
          fileRef: 'ref',
          mimeType: 'application/pdf',
          sizeBytes: 1,
          scanState: 'CLEAN',
        },
        'idem-test-1',
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(tx.admission_evidence_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'item-1',
          tenant_id: 'tenant-1',
          receipt_state: 'RESERVED',
        }),
      }),
    );
  });

  it('refuses custody, a dirty object, a reused intent, and an untagged release', async () => {
    const custody = new NoAdmissionsEvidenceCustody();
    await expect(custody.issueUploadCapability()).rejects.toBeInstanceOf(
      DomainException,
    );
    await expect(custody.inspectStoredObject('ref')).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(() =>
      assertReceivable(null, {
        declared_mime_type: 'application/pdf',
        declared_size_bytes: 1,
      }),
    ).toThrow(DomainException);
    expect(intentReused().code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    const guard = new AdmissionsEvidenceItemReleaseGuard({
      getAllAndOverride: () => undefined,
    } as never);
    expect(() =>
      guard.canActivate({ getHandler() {}, getClass() {} } as ExecutionContext),
    ).toThrow(DomainException);
  });
});
