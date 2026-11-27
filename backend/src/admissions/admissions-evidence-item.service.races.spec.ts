import { Prisma } from '@prisma/client';
import { AdmissionsEvidenceItemService } from './admissions-evidence-item.service';
import * as h from './admissions-evidence-item-helper';

jest.mock('./admissions-evidence-item-helper', () => ({
  ADMISSIONS_EVIDENCE_CUSTODY: 'CUSTODY',
  EVIDENCE_UPLOAD_TTL_SECONDS: 900,
  assertEvidenceFileAllowed: jest.fn(),
  assertReceivable: jest.fn(),
  assertReservationLive: jest.fn(),
  commitReceipt: jest.fn(),
  commitReservation: jest.fn(),
  commitVerification: jest.fn(),
  evidenceItemStateConflict: jest.fn((m: string) => new Error(`conflict:${m}`)),
  loadOpenRequest: jest.fn(),
  loadScopedItem: jest.fn(),
  receiptReplay: jest.fn(),
  reserveReplay: jest.fn(),
  toEvidenceItemView: jest.fn((r: object) => ({ view: r })),
  verifyReplay: jest.fn(),
}));

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const m = (name: string) => h[name as keyof typeof h] as unknown as jest.Mock;

describe('AdmissionsEvidenceItemService', () => {
  const prisma = { $transaction: jest.fn() };
  const audit = {};
  const scope = { assert: jest.fn() };
  const custody = {
    issueUploadCapability: jest.fn(),
    inspectStoredObject: jest.fn(),
  };
  const service = new AdmissionsEvidenceItemService(
    prisma as never,
    audit as never,
    scope as never,
    custody as never,
  );
  const dto = {
    organization_id: 'o1',
    intent_id: 'i1',
    mime_type: 'application/pdf',
    size_bytes: 10,
  } as never;
  const at = { tenantId: 't1', organizationId: 'o1', applicationId: 'app-1' };

  beforeEach(() => {
    jest.resetAllMocks();
    m('evidenceItemStateConflict').mockImplementation(
      (msg: string) => new Error(`conflict:${msg}`),
    );
    m('toEvidenceItemView').mockImplementation((r: object) => ({ view: r }));
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn('tx'),
    );
  });

  describe('reserve', () => {
    it('checks the receive capability, reserves durably, then mints the upload capability', async () => {
      m('reserveReplay').mockResolvedValue(null);
      m('loadOpenRequest').mockResolvedValue('request');
      m('commitReservation').mockResolvedValue({
        id: 'it1',
        custody_path: 'p',
        declared_mime_type: 'application/pdf',
      });
      custody.issueUploadCapability.mockResolvedValue({
        uploadUrl: 'https://u',
      });
      const out = await service.reserve('t1', 'app-1', 'req-1', dto, 'a1');
      expect(scope.assert).toHaveBeenCalledWith(
        't1',
        'a1',
        'o1',
        'admissions.evidence_receive',
        'Evidence not found.',
      );
      expect(m('commitReservation')).toHaveBeenCalledWith(
        'tx',
        audit,
        at,
        'request',
        dto,
        'a1',
      );
      expect(custody.issueUploadCapability).toHaveBeenCalledWith({
        tenantId: 't1',
        path: 'p',
        mimeType: 'application/pdf',
        sizeBytes: 10,
        expiresInSeconds: 900,
      });
      expect(out.upload).toEqual({ upload_url: 'https://u', expires_in: 900 });
    });

    it('returns a replay without minting a new capability', async () => {
      m('reserveReplay').mockResolvedValue('replayed');
      await expect(
        service.reserve('t1', 'app-1', 'req-1', dto, 'a1'),
      ).resolves.toEqual({ item: 'replayed', upload: null });
      expect(custody.issueUploadCapability).not.toHaveBeenCalled();
    });

    it('returns the concurrent winner on a unique violation, else a state conflict', async () => {
      m('reserveReplay')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce('winner');
      m('loadOpenRequest').mockResolvedValue('request');
      prisma.$transaction.mockRejectedValue(unique());
      await expect(
        service.reserve('t1', 'app-1', 'req-1', dto, 'a1'),
      ).resolves.toEqual({ item: 'winner', upload: null });
      m('reserveReplay').mockResolvedValue(null);
      await expect(
        service.reserve('t1', 'app-1', 'req-1', dto, 'a1'),
      ).rejects.toThrow(/reserved at the same time/);
      const boom = new Error('db');
      prisma.$transaction.mockRejectedValue(boom);
      await expect(
        service.reserve('t1', 'app-1', 'req-1', dto, 'a1'),
      ).rejects.toBe(boom);
    });
  });

  describe('confirmReceipt', () => {
    beforeEach(() => {
      m('receiptReplay').mockResolvedValue(null);
      m('loadScopedItem').mockResolvedValue({ id: 'it1', custody_path: 'p' });
      custody.inspectStoredObject.mockResolvedValue('stored');
    });

    it('commits receipt after inspecting the stored object', async () => {
      m('commitReceipt').mockResolvedValue('received');
      await expect(
        service.confirmReceipt('t1', 'app-1', 'it1', dto, 'a1'),
      ).resolves.toBe('received');
      expect(custody.inspectStoredObject).toHaveBeenCalledWith({
        tenantId: 't1',
        path: 'p',
      });
      expect(m('assertReceivable')).toHaveBeenCalledWith('stored', {
        id: 'it1',
        custody_path: 'p',
      });
    });

    it('replays without inspecting storage', async () => {
      m('receiptReplay').mockResolvedValue('replayed');
      await expect(
        service.confirmReceipt('t1', 'app-1', 'it1', dto, 'a1'),
      ).resolves.toBe('replayed');
      expect(custody.inspectStoredObject).not.toHaveBeenCalled();
    });

    it('returns the winner or rethrows the unique violation', async () => {
      const dup = unique();
      prisma.$transaction.mockRejectedValue(dup);
      m('receiptReplay')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce('winner');
      await expect(
        service.confirmReceipt('t1', 'app-1', 'it1', dto, 'a1'),
      ).resolves.toBe('winner');
      m('receiptReplay').mockResolvedValue(null);
      await expect(
        service.confirmReceipt('t1', 'app-1', 'it1', dto, 'a1'),
      ).rejects.toBe(dup);
      const boom = new Error('db');
      prisma.$transaction.mockRejectedValue(boom);
      await expect(
        service.confirmReceipt('t1', 'app-1', 'it1', dto, 'a1'),
      ).rejects.toBe(boom);
    });
  });

  describe('verify', () => {
    beforeEach(() => {
      m('verifyReplay').mockResolvedValue(null);
      m('loadScopedItem').mockResolvedValue({
        id: 'it1',
        receipt_state: 'RECEIVED',
      });
    });

    it('requires the verify capability and commits for a RECEIVED item', async () => {
      m('commitVerification').mockResolvedValue('verified');
      await expect(
        service.verify('t1', 'app-1', 'it1', dto, 'a1'),
      ).resolves.toBe('verified');
      expect(scope.assert).toHaveBeenCalledWith(
        't1',
        'a1',
        'o1',
        'admissions.evidence_verify',
        'Evidence not found.',
      );
    });

    it('replays without loading the item', async () => {
      m('verifyReplay').mockResolvedValue('replayed');
      await expect(
        service.verify('t1', 'app-1', 'it1', dto, 'a1'),
      ).resolves.toBe('replayed');
      expect(m('loadScopedItem')).not.toHaveBeenCalled();
    });

    it('refuses an item that has not been received', async () => {
      m('loadScopedItem').mockResolvedValue({
        id: 'it1',
        receipt_state: 'RESERVED',
      });
      await expect(
        service.verify('t1', 'app-1', 'it1', dto, 'a1'),
      ).rejects.toThrow(/Only received evidence/);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('returns the winner on a unique violation, else a state conflict, and rethrows others', async () => {
      prisma.$transaction.mockRejectedValue(unique());
      m('verifyReplay')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce('winner');
      await expect(
        service.verify('t1', 'app-1', 'it1', dto, 'a1'),
      ).resolves.toBe('winner');
      m('verifyReplay').mockResolvedValue(null);
      await expect(
        service.verify('t1', 'app-1', 'it1', dto, 'a1'),
      ).rejects.toThrow(/recorded at the same time/);
      const boom = new Error('db');
      prisma.$transaction.mockRejectedValue(boom);
      await expect(
        service.verify('t1', 'app-1', 'it1', dto, 'a1'),
      ).rejects.toBe(boom);
    });
  });
});
