import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MiscGuardianVerifyService } from './misc-guardian-verify.service';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';

describe('MiscGuardianVerifyService', () => {
  let service: MiscGuardianVerifyService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    parent_verifications: {
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const rateLimit = { check: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscGuardianVerifyService,
        { provide: PrismaService, useValue: prisma },
        { provide: RateLimitService, useValue: rateLimit },
      ],
    }).compile();
    service = module.get(MiscGuardianVerifyService);
    jest.clearAllMocks();
    // Default: under the brute-force cap so existing validateOtp tests pass.
    rateLimit.check.mockResolvedValue({
      allowed: true,
      current: 1,
      remaining: 4,
    });
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    // R16-01 FK guard default: the linked student is in the caller's tenant.
    prisma.students.findFirst.mockResolvedValue({ id: 's1' });
    // Symmetric FK guard default: the linked guardian is in the caller's tenant.
    prisma.guardians.findFirst.mockResolvedValue({ id: 'p1' });
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(
      service.createVerification('u1', {
        parent_id: 'p1',
        student_id: 's1',
        verification_method: 'phone',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('creates a new verification scoped to the tenant', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValueOnce(null);
    prisma.parent_verifications.create.mockResolvedValue({ id: 'v1' });
    await service.createVerification('u1', {
      parent_id: 'p1',
      student_id: 's1',
      verification_method: 'phone',
    });
    expect(prisma.parent_verifications.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        parent_id: 'p1',
        student_id: 's1',
        status: 'pending',
      }),
    });
  });

  it('re-opens an existing verification instead of creating a duplicate', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValueOnce({ id: 'old' });
    prisma.parent_verifications.update.mockResolvedValue({ id: 'old' });

    await service.createVerification('u1', {
      parent_id: 'p1',
      student_id: 's1',
      verification_method: 'phone',
    });

    expect(prisma.parent_verifications.update).toHaveBeenCalledWith({
      where: { id: 'old' },
      data: expect.objectContaining({ status: 'pending', verified_at: null }),
    });
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  // R16-01 (sweep): the verification links a parent to a client-supplied
  // student_id; a foreign-tenant student must 404 before any link is written.
  it('R16-01: rejects a foreign-tenant student_id and never writes', async () => {
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.createVerification('u1', {
        parent_id: 'p1',
        student_id: 'foreign-s',
        verification_method: 'phone',
      }),
    ).rejects.toThrow('not found');
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-s', tenant_id: 't1', deleted_at: null },
      select: { id: true },
    });
    expect(prisma.parent_verifications.findFirst).not.toHaveBeenCalled();
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  // Symmetric to R16-01: parent_id is a client-supplied FK to the tenant-scoped
  // guardians table; a foreign-tenant guardian must 404 before any link/write.
  it('rejects a foreign-tenant parent_id and never writes', async () => {
    prisma.guardians.findFirst.mockResolvedValue(null);

    await expect(
      service.createVerification('u1', {
        parent_id: 'foreign-p',
        student_id: 's1',
        verification_method: 'phone',
      }),
    ).rejects.toThrow('Guardian not found');
    expect(prisma.guardians.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-p', tenant_id: 't1' },
      select: { id: true },
    });
    expect(prisma.parent_verifications.findFirst).not.toHaveBeenCalled();
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  it('sendOtp 404s when no pending verification', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.sendOtp('u1', { parent_id: 'p1', method: 'phone' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('sendOtp returns a 6-digit code', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    const res = await service.sendOtp('u1', {
      parent_id: 'p1',
      method: 'phone',
    });
    expect(res.code).toMatch(/^\d{6}$/);
  });

  it('validateOtp 404s when no pending verification exists', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.validateOtp('u1', { parent_id: 'p1', code: '123456' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('validateOtp rejects when the stored code is null', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValueOnce({
      id: 'v1',
      verification_code: null,
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    await expect(
      service.validateOtp('u1', { parent_id: 'p1', code: '123456' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('validateOtp succeeds with null expiry/created timestamps', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '654321',
      expires_at: null,
      created_at: null,
    });
    prisma.parent_verifications.update.mockResolvedValue({
      id: 'v1',
      expires_at: null,
      created_at: null,
    });

    const res = await service.validateOtp('u1', {
      parent_id: 'p1',
      code: '654321',
    });

    // null expiry skips the expiry branch; null timestamps fall back.
    expect(res.expires_at).toBeNull();
    expect(typeof res.created_at).toBe('string');
  });

  it('validateOtp rejects a wrong code', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '111111',
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    await expect(
      service.validateOtp('u1', { parent_id: 'p1', code: '000000' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('validateOtp locks out after too many attempts (brute-force cap)', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '111111',
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    // Cap exceeded: reject BEFORE comparing the code, keyed on the record id.
    rateLimit.check.mockResolvedValue({
      allowed: false,
      current: 6,
      remaining: 0,
    });
    await expect(
      service.validateOtp('u1', { parent_id: 'p1', code: '000000' }),
    ).rejects.toThrow('Too many attempts');
    // The cap keys on the server-resolved record id, not the client parent_id.
    expect(rateLimit.check).toHaveBeenCalledWith(
      'guardian-otp-verify:v1',
      5,
      15 * 60,
    );
    // It short-circuits before the wrong-code branch would even run.
    expect(prisma.parent_verifications.update).not.toHaveBeenCalled();
  });

  it('validateOtp marks verified on a correct code', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '123456',
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    prisma.parent_verifications.update.mockResolvedValue({
      id: 'v1',
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    const res = await service.validateOtp('u1', {
      parent_id: 'p1',
      code: '123456',
    });
    expect(res.used).toBe(true);
    expect(prisma.parent_verifications.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'verified' }),
      }),
    );
  });

  it('validateOtp expires an old code', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '123456',
      expires_at: new Date(Date.now() - 1000),
      created_at: new Date(),
    });
    prisma.parent_verifications.update.mockResolvedValue({});
    await expect(
      service.validateOtp('u1', { parent_id: 'p1', code: '123456' }),
    ).rejects.toThrow(BadRequestException);
  });
});
