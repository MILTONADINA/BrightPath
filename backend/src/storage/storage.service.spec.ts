import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { StorageService } from './storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import type { StorageCaller } from './storage-object-scope.helper';
import { servableStorageRecord } from './storage-servable.spec-helper';

const T = 'tenant-1';
const RID = '6f1d2c4e-8a9b-4c3d-9e2f-1a2b3c4d5e6f';
const KEY = 'tenant-1/attachment/2026/lesson.pdf';
const CALLER: StorageCaller = {
  tenantId: T,
  scope: { tenantWide: false, organizationIds: ['school-1'] },
};

describe('StorageService', () => {
  let service: StorageService;
  let findFirst: jest.Mock;
  let createSignedUrl: jest.Mock;
  const from = jest.fn();

  beforeEach(async () => {
    createSignedUrl = jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://cdn/x?t=1' },
      error: null,
    });
    from.mockReturnValue({ createSignedUrl });
    findFirst = jest.fn().mockResolvedValue({ path: KEY });
    const prisma = {
      file_upload_intents: { findFirst },
      file_records: { findFirst: async () => servableStorageRecord(KEY) },
    };
    const supabase = { getClient: () => ({ storage: { from } }) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = module.get(StorageService);
  });

  afterEach(() => jest.clearAllMocks());

  it('refuses a caller with no school before any read (403)', async () => {
    await expect(
      service.createSignedUrl(
        { tenantId: T, scope: { tenantWide: false, organizationIds: [] } },
        { reservationId: RID },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it('404s when no confirmed in-scope reservation matches', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      service.createSignedUrl(CALLER, { reservationId: RID }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(from).not.toHaveBeenCalled();
  });

  it('signs the server-derived key, download-only, in the reservation bucket', async () => {
    const res = await service.createSignedUrl(CALLER, {
      reservationId: RID,
      expiresIn: 60,
    });
    expect(from).toHaveBeenCalledWith('file-promoted');
    expect(createSignedUrl).toHaveBeenCalledWith(`${KEY}/promoted`, 60, {
      download: true,
    });
    expect(res).toEqual({ signedUrl: 'https://cdn/x?t=1' });
  });

  it.each([
    [99_999, 300],
    [undefined, 300],
    [0, 1],
  ])('clamps expiresIn %p to %p seconds', async (expiresIn, ttl) => {
    await service.createSignedUrl(CALLER, { reservationId: RID, expiresIn });
    expect(createSignedUrl).toHaveBeenCalledWith(`${KEY}/promoted`, ttl, {
      download: true,
    });
  });

  it.each([
    [{ data: null, error: { message: 'boom' } }],
    [{ data: { signedUrl: '' }, error: null }],
  ])('throws ServiceUnavailable when storage cannot sign', async (outcome) => {
    createSignedUrl.mockResolvedValue(outcome);
    await expect(
      service.createSignedUrl(CALLER, { reservationId: RID }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
