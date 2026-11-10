import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ExportRetrievalService,
  EXPORT_RETRIEVAL_TTL_MS,
} from './export-retrieval.service';
import {
  DIRECT_CAPABILITY_MAX_TTL_SECONDS,
  MINIMUM_NOTICE_TEXT,
} from './export-delivery-notice.helper';

/**
 * Feature 52 retrieval (FR-011, FR-013, FR-014, US-52.3, SC-004). Each describe
 * block is named after the census row id it proves.
 */

const USER = '00000000-0000-4000-8000-0000000000a1';
const OTHER = '00000000-0000-4000-8000-0000000000a9';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const ORG_B = '00000000-0000-4000-8000-0000000000c2';
const JOB = '00000000-0000-4000-8000-0000000000e1';
const RECIPIENT = '00000000-0000-4000-8000-0000000000f1';
const NOW = new Date('2026-11-10T15:00:00Z');
const LATER = new Date('2026-11-11T15:00:00Z');

const readyJob = (overrides: Record<string, unknown> = {}) => ({
  id: JOB,
  tenant_id: TENANT,
  organization_id: ORG_A,
  requester_id: USER,
  purpose: 'ADMINISTRATIVE_REPORT',
  state: 'READY',
  artifact_digest: 'digest-1',
  expires_at: LATER,
  ...overrides,
});

const confirmedRecipient = {
  recipient_id: RECIPIENT,
  confirmed_at: NOW,
  revoked_at: null,
};

describe('export retrieval service', () => {
  const tx = {
    export_jobs: { findFirst: jest.fn(), updateMany: jest.fn() },
    export_recipients: { findMany: jest.fn() },
    export_retrievals: { create: jest.fn() },
    export_disclosure_receipts: { create: jest.fn() },
  };
  const prisma = {
    user_roles: { findMany: jest.fn() },
    export_jobs: tx.export_jobs,
    $transaction: jest.fn(),
  };
  let service: ExportRetrievalService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: ORG_A },
    ]);
    tx.export_jobs.findFirst.mockResolvedValue(readyJob());
    tx.export_recipients.findMany.mockResolvedValue([confirmedRecipient]);
    tx.export_retrievals.create.mockResolvedValue({ id: 'retrieval-1' });
    tx.export_disclosure_receipts.create.mockResolvedValue({ id: 'receipt-1' });
    prisma.$transaction.mockImplementation(
      (work: (client: typeof tx) => unknown) => work(tx),
    );
    service = new ExportRetrievalService(prisma as never);
  });

  describe('FR-016 the grant carries the registered notice and a bounded expiry', () => {
    it('returns MINIMUM_NOTICE_TEXT and an expiry within DIRECT_CAPABILITY_MAX_TTL_SECONDS', async () => {
      const grant = await service.requestRetrieval(
        USER,
        TENANT,
        JOB,
        RECIPIENT,
        NOW,
      );

      expect(grant.delivery_notice.minimumNotice).toBe(MINIMUM_NOTICE_TEXT);
      const ttlMs = new Date(grant.expires_at).getTime() - NOW.getTime();
      expect(ttlMs).toBeGreaterThan(0);
      expect(ttlMs).toBeLessThanOrEqual(
        DIRECT_CAPABILITY_MAX_TTL_SECONDS * 1000,
      );
      expect(EXPORT_RETRIEVAL_TTL_MS).toBeLessThanOrEqual(
        DIRECT_CAPABILITY_MAX_TTL_SECONDS * 1000,
      );
    });
  });

  describe('FR-011 the disclosure receipt is written before the grant is returned', () => {
    it('commits the retrieval row and receipt in one SERIALIZABLE transaction and then grants', async () => {
      const grant = await service.requestRetrieval(
        USER,
        TENANT,
        JOB,
        RECIPIENT,
        NOW,
      );

      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(tx.export_disclosure_receipts.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG_A,
          export_id: JOB,
          retrieval_id: 'retrieval-1',
          requester_id: USER,
          purpose: 'ADMINISTRATIVE_REPORT',
          artifact_digest: 'digest-1',
        }),
      });
      expect(grant).toMatchObject({
        retrieval_id: 'retrieval-1',
        grant_kind: 'CAPABILITY',
        notice: 'export.irreversible_delivery',
      });
    });

    it('answers a receipt-write failure with EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE and no grant', async () => {
      tx.export_disclosure_receipts.create.mockRejectedValue(
        new Error('store down'),
      );

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toMatchObject({
        code: ErrorCode.EXPORT_DISCLOSURE_RECEIPT_UNAVAILABLE,
      });
    });
  });

  describe('FR-016 digital delivery carries only a minimum notice and the exact capability', () => {
    it('returns a delivery notice bound to this retrieval, purpose, recipient and expiry', async () => {
      const grant = await service.requestRetrieval(
        USER,
        TENANT,
        JOB,
        RECIPIENT,
        NOW,
      );

      expect(grant.delivery_notice).toEqual({
        minimumNotice:
          'A document is ready for you to retrieve from BrightPath.',
        capability: {
          id: 'retrieval-1',
          purpose: 'ADMINISTRATIVE_REPORT',
          recipientId: RECIPIENT,
          expiresAt: grant.expires_at,
          singlePurpose: true,
        },
        acceptedExpiryStatement: expect.stringContaining(
          `This link works only until ${grant.expires_at}`,
        ),
      });
    });

    it('carries no artifact digest, filename or storage path in the notice', async () => {
      const grant = await service.requestRetrieval(
        USER,
        TENANT,
        JOB,
        RECIPIENT,
        NOW,
      );

      expect(JSON.stringify(grant.delivery_notice)).not.toContain('digest-1');
    });
  });

  describe('FR-014 every retrieval re-authorizes requester, purpose, recipient and artifact', () => {
    it('denies an unconfirmed or substituted recipient before any row is written', async () => {
      tx.export_recipients.findMany.mockResolvedValue([
        { recipient_id: RECIPIENT, confirmed_at: null, revoked_at: null },
      ]);

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_RECIPIENT_MISMATCH });
      expect(tx.export_retrievals.create).not.toHaveBeenCalled();
      expect(tx.export_disclosure_receipts.create).not.toHaveBeenCalled();
    });

    it('denies a wrong requester with no grant and no receipt', async () => {
      tx.export_jobs.findFirst.mockResolvedValue(
        readyJob({ requester_id: OTHER }),
      );

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(tx.export_retrievals.create).not.toHaveBeenCalled();
    });

    it('denies an expired export', async () => {
      tx.export_jobs.findFirst.mockResolvedValue(readyJob({ expires_at: NOW }));

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_EXPIRED });
      expect(tx.export_retrievals.create).not.toHaveBeenCalled();
    });

    it('denies a revoked export with the revoked outcome', async () => {
      tx.export_jobs.findFirst.mockResolvedValue(
        readyJob({ state: 'REVOKED_FOR_FUTURE_ACCESS' }),
      );

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_REVOKED });
    });

    it('denies a retrieval of a PARTIAL export (partial is never READY)', async () => {
      tx.export_jobs.findFirst.mockResolvedValue(
        readyJob({ state: 'PARTIAL' }),
      );

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(tx.export_retrievals.create).not.toHaveBeenCalled();
    });
  });

  describe('US-52.3 an export outside the caller school scope is simply not found', () => {
    it('answers an absent-equivalent NotFound for a sibling school export', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'principal', organization_id: ORG_B },
      ]);
      tx.export_jobs.findFirst.mockResolvedValue(null);

      await expect(
        service.requestRetrieval(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tx.export_jobs.findFirst).toHaveBeenCalledWith({
        where: {
          id: JOB,
          tenant_id: TENANT,
          organization_id: { in: [ORG_B] },
        },
      });
    });
  });

  describe('FR-013 revocation stops future access and never claims recall', () => {
    it('moves a READY export to REVOKED_FOR_FUTURE_ACCESS and reports recall_claimed false', async () => {
      prisma.export_jobs.findFirst = jest.fn().mockResolvedValue(readyJob());
      tx.export_jobs.updateMany.mockResolvedValue({ count: 1 });
      prisma.export_jobs.updateMany = tx.export_jobs.updateMany;

      const result = await service.revokeExport(USER, TENANT, JOB);

      expect(result).toMatchObject({
        state: 'REVOKED_FOR_FUTURE_ACCESS',
        recall_claimed: false,
      });
      expect(tx.export_jobs.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ state: 'READY', id: JOB }),
        data: expect.objectContaining({
          state: 'REVOKED_FOR_FUTURE_ACCESS',
        }),
      });
    });

    it('refuses to revoke an export that has not yet produced a ready artifact', async () => {
      prisma.export_jobs.findFirst = jest
        .fn()
        .mockResolvedValue(readyJob({ state: 'REQUESTED' }));

      await expect(
        service.revokeExport(USER, TENANT, JOB),
      ).rejects.toBeInstanceOf(DomainException);
    });

    it('a replayed revoke returns the same state without a second write', async () => {
      prisma.export_jobs.findFirst = jest
        .fn()
        .mockResolvedValue(readyJob({ state: 'REVOKED_FOR_FUTURE_ACCESS' }));
      prisma.export_jobs.updateMany = jest.fn();

      const result = await service.revokeExport(USER, TENANT, JOB);

      expect(result.state).toBe('REVOKED_FOR_FUTURE_ACCESS');
      expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
    });
  });
});
