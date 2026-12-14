/**
 * FR-011 (BP-EXPORT-DOWNLOAD-001): a document retrieval commits its disclosure
 * receipt BEFORE the byte capability (signed URL) is minted, and fails before
 * disclosure when the receipt cannot be retained. The tenant/access check runs
 * before both.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { BadGatewayException, NotFoundException } from '@nestjs/common';
import { DocumentsManagerService } from './documents-manager.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException, ErrorCode } from '../common/errors';
import { releaseDocumentDownload } from './document-download.helper';

const ROW = {
  id: 'd1',
  tenant_id: 't1',
  title: 'Policy',
  description: null,
  file_name: 'p.pdf',
  file_url:
    'http://127.0.0.1:54321/storage/v1/object/public/file-promoted/t1/documents/abc-p.pdf',
  file_size: BigInt(2048),
  file_type: 'application/pdf',
  category: 'administrative',
  uploaded_by: 'u9',
  access_level: 'public',
  related_entity_type: null,
  related_entity_id: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-02T00:00:00Z'),
};

describe('FR-011 document download: receipt first, then sign', () => {
  let service: DocumentsManagerService;
  let prisma: any;
  let createSignedUrl: jest.Mock;
  let supabase: { getClient: jest.Mock };
  let order: string[];

  beforeEach(async () => {
    order = [];
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      documents: { findFirst: jest.fn().mockResolvedValue(ROW) },
      $executeRaw: jest.fn(async () => {
        order.push('receipt');
        return 1;
      }),
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    createSignedUrl = jest.fn(async () => {
      order.push('sign');
      return {
        data: { signedUrl: 'http://127.0.0.1:54321/signed?token=xyz' },
        error: null,
      };
    });
    supabase = {
      getClient: jest.fn().mockReturnValue({
        storage: { from: jest.fn().mockReturnValue({ createSignedUrl }) },
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsManagerService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = module.get(DocumentsManagerService);
  });

  it('on success writes the receipt, then mints the signed URL', async () => {
    const result = await service.downloadUrl('u1', 'd1');
    expect(result).toEqual({ url: 'http://127.0.0.1:54321/signed?token=xyz' });
    expect(order).toEqual(['receipt', 'sign']);
    expect(prisma.$executeRaw.mock.calls[0][0].values).toEqual([
      't1',
      'd1',
      'u1',
      'downloaded',
    ]);
    // Feature 79 FR-004/FR-007: an attachment download under the stored safe name.
    expect(createSignedUrl).toHaveBeenCalledWith(
      't1/documents/abc-p.pdf',
      300,
      {
        download: 'p.pdf',
      },
    );
  });

  it('a receipt-write failure fails the retrieval and never mints a URL', async () => {
    prisma.$executeRaw.mockRejectedValueOnce(new Error('db down'));
    const err = await service.downloadUrl('u1', 'd1').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.DOCUMENT_DISCLOSURE_RECEIPT_UNAVAILABLE,
    );
    expect((err as DomainException).getStatus()).toBe(503);
    expect(createSignedUrl).not.toHaveBeenCalled();
    expect(supabase.getClient).not.toHaveBeenCalled();
  });

  it('the tenant/access check runs before both steps', async () => {
    prisma.documents.findFirst.mockResolvedValueOnce(null);
    await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it('SEC-100 rechecks current scope after the receipt and before minting', async () => {
    prisma.documents.findFirst
      .mockResolvedValueOnce(ROW)
      .mockResolvedValueOnce(null);
    await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.documents.findFirst).toHaveBeenCalledTimes(2);
    expect(prisma.documents.findFirst.mock.calls[1][0]).toEqual(
      prisma.documents.findFirst.mock.calls[0][0],
    );
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it.each([
    'http://127.0.0.1:54321/storage/v1/object/public/file-promoted/t1/documents/replacement.pdf',
    'http://127.0.0.1:54321/storage/v1/object/public/file-promoted/t2/documents/foreign.pdf',
  ])(
    'SEC-100 refuses object-reference substitution during receipt persistence: %s',
    async (fileUrl) => {
      prisma.$executeRaw.mockImplementationOnce(async () => {
        order.push('receipt');
        prisma.documents.findFirst.mockResolvedValue({
          ...ROW,
          file_url: fileUrl,
        });
        return 1;
      });

      await expect(service.downloadUrl('u1', 'd1')).rejects.toThrow(
        new NotFoundException('Document not found'),
      );
      expect(order).toEqual(['receipt']);
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.documents.findFirst).toHaveBeenCalledTimes(2);
      expect(prisma.documents.findFirst.mock.calls[1][0]).toEqual(
        prisma.documents.findFirst.mock.calls[0][0],
      );
      expect(createSignedUrl).not.toHaveBeenCalled();
      expect(supabase.getClient).not.toHaveBeenCalled();
    },
  );

  it('a caller with no tenant gets not-found with no receipt and no URL', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it('an invalid storage reference fails before the receipt and before signing', async () => {
    await expect(
      releaseDocumentDownload(
        prisma,
        supabase as unknown as SupabaseService,
        { id: 'd1', tenant_id: 't1', file_url: 'not-a-storage-url' },
        'u1',
      ),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it('a signing failure after the receipt releases no URL', async () => {
    createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { message: 'x' },
    });
    await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(order).toEqual(['receipt']);
  });
});
