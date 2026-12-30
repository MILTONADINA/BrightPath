import { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isAdmissionsEvidenceItemOperationAdmitted } from './admissions-release-profile';
import {
  AdmissionsEvidenceItemReleaseGuard,
  loadScopedItem,
  receiptReplay,
} from './admissions-evidence-item-helper';

jest.mock('./admissions-release-profile', () => ({
  ...jest.requireActual('./admissions-release-profile'),
  isAdmissionsEvidenceItemOperationAdmitted: jest.fn(),
}));

const at = {
  tenantId: 'tenant-1',
  organizationId: 'org-1',
  applicationId: 'app-1',
};
const ctx = {
  getHandler: () => undefined,
  getClass: () => undefined,
} as unknown as ExecutionContext;

describe('AdmissionsEvidenceItemReleaseGuard', () => {
  const guard = (operation: string | undefined) =>
    new AdmissionsEvidenceItemReleaseGuard({
      getAllAndOverride: () => operation,
    } as never);

  it('admits a tagged operation the active profile admits', () => {
    (isAdmissionsEvidenceItemOperationAdmitted as jest.Mock).mockReturnValue(
      true,
    );
    expect(guard('evidence.reserve').canActivate(ctx)).toBe(true);
    expect(isAdmissionsEvidenceItemOperationAdmitted).toHaveBeenCalledWith(
      'evidence.reserve',
    );
  });

  it('denies a tagged operation the profile does not admit', () => {
    (isAdmissionsEvidenceItemOperationAdmitted as jest.Mock).mockReturnValue(
      false,
    );
    expect(() => guard('evidence.reserve').canActivate(ctx)).toThrow(
      DomainException,
    );
  });
});

describe('loadScopedItem', () => {
  const item = { id: 'item-1', tenant_id: 'tenant-1' };

  it('404s an application that is not in scope when openness is required', async () => {
    const prisma = {
      admission_applications: { findFirst: jest.fn().mockResolvedValue(null) },
      admission_evidence_items: { findFirst: jest.fn() },
    };
    await expect(
      loadScopedItem(prisma as never, at, 'item-1', { requireOpen: true }),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      prisma.admission_applications.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'app-1', tenant_id: 'tenant-1', organization_id: 'org-1' });
    expect(prisma.admission_evidence_items.findFirst).not.toHaveBeenCalled();
  });

  it('404s an unknown or foreign item', async () => {
    const prisma = {
      admission_evidence_items: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      loadScopedItem(prisma as never, at, 'item-1', { requireOpen: false }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('returns an in-scope item without checking openness when not required', async () => {
    const prisma = {
      admission_evidence_items: {
        findFirst: jest.fn().mockResolvedValue(item),
      },
    };
    await expect(
      loadScopedItem(prisma as never, at, 'item-1', { requireOpen: false }),
    ).resolves.toBe(item);
  });
});

describe('receiptReplay', () => {
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'item-1',
    organization_id: 'org-1',
    application_id: 'app-1',
    tenant_id: 'tenant-1',
    evidence_request_id: 'req-1',
    receipt_state: 'RECEIVED',
    item_version: 1,
    scan_state: 'CLEAN',
    created_at: new Date('2026-11-01T00:00:00.000Z'),
    updated_at: new Date('2026-11-01T00:00:00.000Z'),
    ...over,
  });

  it('returns null when the intent was never used', async () => {
    const prisma = {
      admission_evidence_items: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      receiptReplay(prisma as never, at, 'item-1', 'idem-test-1'),
    ).resolves.toBeNull();
  });

  it('refuses an intent already bound to another item or application', async () => {
    for (const over of [
      { id: 'item-2' },
      { organization_id: 'org-2' },
      { application_id: 'app-2' },
    ]) {
      const prisma = {
        admission_evidence_items: {
          findFirst: jest.fn().mockResolvedValue(row(over)),
        },
      };
      await expect(
        receiptReplay(prisma as never, at, 'item-1', 'idem-test-1'),
      ).rejects.toMatchObject({
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      });
    }
  });

  it('projects the stored item when the same intent replays on the same item', async () => {
    const prisma = {
      admission_evidence_items: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    };
    await expect(
      receiptReplay(prisma as never, at, 'item-1', 'idem-test-1'),
    ).resolves.toMatchObject({ id: 'item-1' });
    expect(
      prisma.admission_evidence_items.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 'tenant-1', receipt_intent_id: 'idem-test-1' });
  });
});
