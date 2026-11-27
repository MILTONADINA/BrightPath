import {
  ConflictException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TranscriptRetrievalService } from './transcript-retrieval.service';

jest.mock('./transcript-issuance-scope.helper', () => ({
  findTenantIssuance: jest.fn(),
  assertIssuanceInScope: jest.fn(),
}));
jest.mock('./transcript-ttl-config.helper', () => ({
  requiredTranscriptTtlMs: jest.fn(() => 60_000),
  TRANSCRIPT_RETRIEVAL_TTL_ENV: 'TRANSCRIPT_RETRIEVAL_TTL_MS',
}));
jest.mock('./transcript-capability.helper', () => ({
  newCapabilityToken: jest.fn(() => 'cap-token'),
  hashCapability: jest.fn(() => 'cap-hash'),
  retrievalEmailNotice: jest.fn(() => 'notice'),
}));

const issuance = jest.requireMock('./transcript-issuance-scope.helper');

describe('TranscriptRetrievalService', () => {
  const audit = { logAwait: jest.fn() };
  const row = {
    request_id: 'req-1',
    retrieval_expires_at: new Date('2099-01-01T00:00:00.000Z'),
    issuer_id: 'issuer-1',
    issuance_no: 1,
    artifact_bytes: Buffer.from('pdf'),
  };

  it('rejects a reused intent, an expired window, and a missing download token', async () => {
    issuance.findTenantIssuance.mockResolvedValue({
      ...row,
      retrieval_expires_at: new Date('2000-01-01T00:00:00.000Z'),
    });
    const prisma = {
      transcript_download_capabilities: { findFirst: jest.fn() },
    };
    const service = new TranscriptRetrievalService(
      prisma as never,
      audit as never,
    );
    await expect(
      service.mintCapability('tenant-1', 'actor-1', 'iss-1', 'idem-test-1'),
    ).rejects.toBeInstanceOf(GoneException);
    issuance.findTenantIssuance.mockResolvedValue(row);
    prisma.transcript_download_capabilities.findFirst.mockResolvedValue({
      issuance_id: 'other',
      issued_to: 'actor-1',
      expires_at: row.retrieval_expires_at,
    });
    await expect(
      service.mintCapability('tenant-1', 'actor-1', 'iss-1', 'idem-test-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.download('tenant-1', 'actor-1', 'iss-1', undefined),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a unique capability insert to a conflict', async () => {
    issuance.findTenantIssuance.mockResolvedValue(row);
    const prisma = {
      transcript_download_capabilities: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest
        .fn()
        .mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 't',
          }),
        ),
    };
    const service = new TranscriptRetrievalService(
      prisma as never,
      audit as never,
    );
    await expect(
      service.mintCapability('tenant-1', 'actor-1', 'iss-1', 'idem-test-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
