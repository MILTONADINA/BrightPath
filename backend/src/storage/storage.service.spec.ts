import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { StorageService } from './storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

const U = 'user-1';
const T = 'tenant-1';

describe('StorageService', () => {
  let service: StorageService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    shared_resources: { findFirst: jest.Mock };
  };
  let createSignedUrl: jest.Mock;
  const from = jest.fn();

  const dto = (over: Record<string, unknown> = {}) => ({
    bucket: 'shared-resources',
    path: 'tenant-1/lesson.pdf',
    expiresIn: 300,
    ...over,
  });

  beforeEach(async () => {
    createSignedUrl = jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://cdn/x?t=1' },
      error: null,
    });
    from.mockReturnValue({ createSignedUrl });
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      shared_resources: {
        findFirst: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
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

  it('rejects a bucket outside the allowlist', async () => {
    await expect(
      service.createSignedUrl(U, dto({ bucket: 'private' })),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('throws NotFound when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.createSignedUrl(U, dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(from).not.toHaveBeenCalled();
  });

  it('throws NotFound when the path is not one of the tenant resources', async () => {
    prisma.shared_resources.findFirst.mockResolvedValueOnce(null);
    await expect(service.createSignedUrl(U, dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(from).not.toHaveBeenCalled();
  });

  it('refuses a path outside the caller tenant prefix (cross-tenant confused deputy)', async () => {
    // Even if the caller planted a foreign object key in their own resource
    // row (shared_resources.findFirst would MATCH), the tenant-prefix gate must
    // reject it BEFORE the ownership lookup — the path is not under `${T}/`.
    prisma.shared_resources.findFirst.mockResolvedValue({ id: 'planted' });
    await expect(
      service.createSignedUrl(U, dto({ path: 'tenant-2/secret/exam.pdf' })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.shared_resources.findFirst).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it('refuses a `..` traversal that would escape the tenant prefix', async () => {
    await expect(
      service.createSignedUrl(U, dto({ path: 'tenant-1/../tenant-2/x.pdf' })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(from).not.toHaveBeenCalled();
  });

  it('verifies ownership tenant-scoped against content.file_paths', async () => {
    await service.createSignedUrl(U, dto());
    expect(prisma.shared_resources.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: T,
        deleted_at: null,
        content: {
          path: ['file_paths'],
          array_contains: 'tenant-1/lesson.pdf',
        },
      },
      select: { id: true },
    });
  });

  it('signs the object and returns the url', async () => {
    const res = await service.createSignedUrl(U, dto());
    expect(from).toHaveBeenCalledWith('shared-resources');
    expect(createSignedUrl).toHaveBeenCalledWith('tenant-1/lesson.pdf', 300);
    expect(res).toEqual({ signedUrl: 'https://cdn/x?t=1' });
  });

  it('clamps ttl above the max to 3600', async () => {
    await service.createSignedUrl(U, dto({ expiresIn: 999999 }));
    expect(createSignedUrl).toHaveBeenCalledWith('tenant-1/lesson.pdf', 3600);
  });

  it('defaults ttl to 3600 when expiresIn is omitted', async () => {
    await service.createSignedUrl(U, dto({ expiresIn: undefined }));
    expect(createSignedUrl).toHaveBeenCalledWith('tenant-1/lesson.pdf', 3600);
  });

  it('clamps a sub-minimum ttl up to 1', async () => {
    await service.createSignedUrl(U, dto({ expiresIn: 0 }));
    expect(createSignedUrl).toHaveBeenCalledWith('tenant-1/lesson.pdf', 1);
  });

  it('throws ServiceUnavailable when storage returns an error', async () => {
    createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { message: 'boom' },
    });
    await expect(service.createSignedUrl(U, dto())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('throws ServiceUnavailable when storage returns no url', async () => {
    createSignedUrl.mockResolvedValueOnce({
      data: { signedUrl: '' },
      error: null,
    });
    await expect(service.createSignedUrl(U, dto())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
