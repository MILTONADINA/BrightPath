import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MiscGuardianVerifyService } from './misc-guardian-verify.service';
import { MiscGuardianOtpDeliveryService } from './misc-guardian-otp-delivery.service';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SmsService } from '../communication/sms/sms.service';
import { guardianOtpIntentId } from './misc-guardian-otp-effect.helper';

describe('MiscGuardianVerifyService', () => {
  const ACTOR_ID = '33333333-3333-4333-8333-333333333333';
  const SCHOOL_ID = '55555555-5555-4555-8555-555555555555';
  const TENANT_ID = '66666666-6666-4666-8666-666666666666';
  const ISSUANCE_ID = '77777777-7777-4777-8777-777777777777';
  let service: MiscGuardianVerifyService;
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    student_guardians: { findFirst: jest.fn() },
    parent_verifications: {
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const rateLimit = { check: jest.fn() };
  const emailService = { sendEmail: jest.fn() };
  const smsService = { sendSms: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscGuardianVerifyService,
        // Real delivery service over mocked Email/Sms/Prisma so the out-of-band
        // dispatch assertions exercise the actual channel-selection logic.
        MiscGuardianOtpDeliveryService,
        { provide: PrismaService, useValue: prisma },
        { provide: RateLimitService, useValue: rateLimit },
        { provide: EmailService, useValue: emailService },
        { provide: SmsService, useValue: smsService },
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
    prisma.profiles.findFirst.mockResolvedValue({ id: 'profile-parent-1' });
    // R16-01 FK guard default: the linked student is in the caller's tenant.
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'school-a',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    // Default: the freshly persisted issuance row anchors the email intent.
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: ISSUANCE_ID,
    });
    // Symmetric FK guard default: the linked guardian is in the caller's tenant
    // and (for delivery) has both an email and a phone on file.
    prisma.guardians.findFirst.mockResolvedValue({
      id: 'p1',
      user_id: 'profile-parent-1',
      email: 'guardian@example.com',
      phone_primary: '+254712345678',
      preferred_contact_method: 'sms',
    });
    // Delivery re-reads the guardian/student link (with its stored contact).
    prisma.student_guardians.findFirst.mockResolvedValue({
      guardians: {
        user_id: 'profile-parent-1',
        email: 'guardian@example.com',
        phone_primary: '+254712345678',
        preferred_contact_method: 'sms',
      },
    });
    emailService.sendEmail.mockResolvedValue({ success: true });
    smsService.sendSms.mockResolvedValue([{ success: true }]);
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
        parent_id: 'profile-parent-1',
        student_id: 's1',
        status: 'pending',
      }),
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const studentLock = prisma.$queryRaw.mock.calls[0][0] as {
      values: unknown[];
    };
    expect(studentLock.values).toEqual(['s1', 't1', 'school-a']);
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
      where: { id: 'old', tenant_id: 't1' },
      data: expect.objectContaining({ status: 'pending', verified_at: null }),
    });
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  // Locking test (OTP replay): reopening a verification must clear any stale
  // code/expiry, otherwise a consumed/superseded OTP would be re-accepted.
  it('clears the stale code + expiry when re-opening a verification', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValueOnce({ id: 'old' });
    prisma.parent_verifications.update.mockResolvedValue({ id: 'old' });

    await service.createVerification('u1', {
      parent_id: 'p1',
      student_id: 's1',
      verification_method: 'phone',
    });

    expect(prisma.parent_verifications.update).toHaveBeenCalledWith({
      where: { id: 'old', tenant_id: 't1' },
      data: expect.objectContaining({
        verification_code: null,
        expires_at: null,
      }),
    });
  });

  it('does not reopen a completed guardian/student verification', async () => {
    const verified = { id: 'verified', status: 'verified' };
    prisma.parent_verifications.findFirst.mockResolvedValueOnce(verified);

    await expect(
      service.createVerification('u1', {
        parent_id: 'p1',
        student_id: 's1',
        verification_method: 'phone',
      }),
    ).resolves.toEqual(verified);

    expect(prisma.parent_verifications.update).not.toHaveBeenCalled();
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
      select: { id: true, organization_id: true },
    });
    expect(prisma.parent_verifications.findFirst).not.toHaveBeenCalled();
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  it('rejects create for a student outside the authorizing role row school', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 's-school-b',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      service.createVerification('u1', {
        parent_id: 'p1',
        student_id: 's-school-b',
        verification_method: 'phone',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  it('does not aggregate an unrelated school role into guardian-verification authority', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 's-school-b',
      organization_id: 'school-b',
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'parent', organization_id: 'school-b' },
    ]);

    await expect(
      service.createVerification('u1', {
        parent_id: 'p1',
        student_id: 's-school-b',
        verification_method: 'phone',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  it.each(['send', 'validate'] as const)(
    'rejects %s for a student outside the caller school before OTP access',
    async (operation) => {
      prisma.students.findFirst.mockResolvedValue({
        id: 's-school-b',
        organization_id: 'school-b',
      });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: 'school-a' },
      ]);

      const action =
        operation === 'send'
          ? service.sendOtp('u1', {
              parent_id: 'p1',
              student_id: 's-school-b',
              method: 'phone',
            })
          : service.validateOtp('u1', {
              parent_id: 'p1',
              student_id: 's-school-b',
              code: '123456',
            });

      await expect(action).rejects.toThrow(ForbiddenException);
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
      expect(prisma.parent_verifications.findFirst).not.toHaveBeenCalled();
      expect(prisma.parent_verifications.updateMany).not.toHaveBeenCalled();
    },
  );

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
      select: { id: true, user_id: true },
    });
    expect(prisma.parent_verifications.findFirst).not.toHaveBeenCalled();
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  it('rejects a guardian row that is not linked to a parent profile', async () => {
    prisma.guardians.findFirst.mockResolvedValue({ id: 'p1', user_id: null });

    await expect(
      service.createVerification('u1', {
        parent_id: 'p1',
        student_id: 's1',
        verification_method: 'phone',
      }),
    ).rejects.toThrow('Guardian has no linked parent profile');
    expect(prisma.parent_verifications.create).not.toHaveBeenCalled();
  });

  it('uses the linked profile key throughout create, send, and validate', async () => {
    prisma.parent_verifications.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'verification-linked' })
      .mockResolvedValueOnce({
        id: 'verification-linked',
        verification_code: '123456',
        expires_at: new Date(Date.now() + 60_000),
        created_at: new Date(),
      });
    prisma.parent_verifications.create.mockResolvedValue({
      id: 'verification-linked',
    });
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    prisma.parent_verifications.update.mockResolvedValue({
      id: 'verification-linked',
      expires_at: null,
      created_at: new Date(),
    });

    await service.createVerification('u1', {
      parent_id: 'p1',
      student_id: 's1',
      verification_method: 'phone',
    });
    await service.sendOtp('u1', {
      parent_id: 'p1',
      student_id: 's1',
      method: 'phone',
    });
    await service.validateOtp('u1', {
      parent_id: 'p1',
      student_id: 's1',
      code: '123456',
    });

    expect(prisma.parent_verifications.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ parent_id: 'profile-parent-1' }),
    );
    expect(
      prisma.parent_verifications.updateMany.mock.calls[0][0].where.parent_id,
    ).toBe('profile-parent-1');
    expect(
      prisma.parent_verifications.findFirst.mock.calls[3][0].where.parent_id,
    ).toBe('profile-parent-1');
  });

  it('sendOtp 404s when no pending verification', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.sendOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        method: 'phone',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('sendOtp delivers OUT-OF-BAND and NEVER returns the code', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    const res = await service.sendOtp('u1', {
      parent_id: 'p1',
      student_id: 's1',
      method: 'phone',
    });
    // The response carries only a non-secret success flag — no code field.
    expect(res).toEqual({ success: true });
    expect((res as Record<string, unknown>).code).toBeUndefined();
    // A 6-digit code was persisted for later validation...
    const persisted = prisma.parent_verifications.updateMany.mock.calls[0][0]
      .data.verification_code as string;
    expect(persisted).toMatch(/^\d{6}$/);
    expect(
      prisma.parent_verifications.findFirst.mock.calls[0][0].where,
    ).toEqual(expect.objectContaining({ student_id: 's1' }));
    expect(
      prisma.parent_verifications.updateMany.mock.calls[0][0].where,
    ).toEqual(
      expect.objectContaining({
        tenant_id: 't1',
        parent_id: 'profile-parent-1',
        student_id: 's1',
        status: 'pending',
      }),
    );
    // ...and dispatched to the guardian phone on file via SMS (method=phone),
    // carrying that exact persisted code — not echoed to the caller.
    expect(smsService.sendSms).toHaveBeenCalledWith(
      [{ phone: '+254712345678' }],
      expect.stringContaining(persisted),
      undefined,
      't1',
    );
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  // Locking test (SMS/email-bombing + cost abuse): a 2nd sendOtp within the 60s
  // resend cooldown must be rejected (429) BEFORE any new code is minted or
  // delivered — otherwise one caller could fire ~120 real messages/min at a
  // guardian. The cooldown reads the last-sent stamp off the pending row.
  it('sendOtp rejects a 2nd send within the 60s cooldown without delivering', async () => {
    // A pending row that already carries a code was sent 5s ago.
    prisma.parent_verifications.findFirst.mockResolvedValue({
      updated_at: new Date(Date.now() - 5000),
    });
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      service.sendOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        method: 'phone',
      }),
    ).rejects.toMatchObject({ status: 429 });

    // No new code minted, and NOTHING dispatched out-of-band.
    expect(prisma.parent_verifications.updateMany).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('sendOtp allows a resend once the cooldown has elapsed', async () => {
    // Last send was 2 minutes ago — well past the 60s cooldown.
    prisma.parent_verifications.findFirst.mockResolvedValue({
      updated_at: new Date(Date.now() - 120000),
    });
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    await service.sendOtp('u1', {
      parent_id: 'p1',
      student_id: 's1',
      method: 'phone',
    });
    expect(prisma.parent_verifications.updateMany).toHaveBeenCalled();
    expect(smsService.sendSms).toHaveBeenCalled();
  });

  it('sendOtp emails the guardian under the persisted tenant effect context', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: SCHOOL_ID,
    });
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT_ID });
    await service.sendOtp(ACTOR_ID, {
      parent_id: 'p1',
      student_id: 's1',
      method: 'email',
    });
    const generation = prisma.parent_verifications.updateMany.mock.calls[0][0]
      .data.updated_at as Date;
    const effect = emailService.sendEmail.mock.calls[0][1] as {
      scope: Record<string, string>;
      intentId: string;
    };
    // The caller persists the generation and anchors the intent to the durable
    // row id — not to anything minted inside the send.
    expect(effect.scope).toEqual({
      tenantId: TENANT_ID,
      organizationId: SCHOOL_ID,
      actorId: ACTOR_ID,
    });
    expect(effect.intentId).toBe(
      guardianOtpIntentId({
        tenantId: TENANT_ID,
        organizationId: SCHOOL_ID,
        actorId: ACTOR_ID,
        parentProfileId: 'profile-parent-1',
        studentId: 's1',
        verificationId: ISSUANCE_ID,
        issuedAt: generation,
      }),
    );
    expect(emailService.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'guardian@example.com',
        subject: 'Your verification code',
        html: expect.stringContaining('verification code'),
      }),
      expect.anything(),
    );
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('sendOtp falls back to email when phone requested but no phone on file', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: SCHOOL_ID,
    });
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT_ID });
    prisma.student_guardians.findFirst.mockResolvedValue({
      guardians: {
        user_id: 'profile-parent-1',
        email: 'guardian@example.com',
        phone_primary: null,
        preferred_contact_method: 'sms',
      },
    });
    await service.sendOtp(ACTOR_ID, {
      parent_id: 'p1',
      student_id: 's1',
      method: 'phone',
    });
    expect(emailService.sendEmail).toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('sendOtp throws 400 when no contact is on file (never echoes code)', async () => {
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 1 });
    prisma.student_guardians.findFirst.mockResolvedValue({
      guardians: {
        user_id: 'profile-parent-1',
        email: null,
        phone_primary: null,
        preferred_contact_method: null,
      },
    });
    await expect(
      service.sendOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        method: 'phone',
      }),
    ).rejects.toThrow('No contact on file');
    expect(emailService.sendEmail).not.toHaveBeenCalled();
    expect(smsService.sendSms).not.toHaveBeenCalled();
  });

  it('validateOtp 404s when no pending verification exists', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.validateOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        code: '123456',
      }),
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
      service.validateOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        code: '123456',
      }),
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
      student_id: 's1',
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
      service.validateOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        code: '000000',
      }),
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
      service.validateOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        code: '000000',
      }),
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
      student_id: 's1',
      code: '123456',
    });
    expect(res.used).toBe(true);
    expect(prisma.parent_verifications.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'v1',
          tenant_id: 't1',
          parent_id: 'profile-parent-1',
          student_id: 's1',
          status: 'pending',
          verification_code: '123456',
        }),
        data: expect.objectContaining({ status: 'verified' }),
      }),
    );
  });

  it('rejects when another request wins the atomic OTP consume', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '123456',
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    prisma.parent_verifications.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.validateOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        code: '123456',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  // Locking test (OTP replay): consuming the code must null it out on the row so
  // the same code cannot be re-accepted after verification.
  it('nulls the code + expiry when consuming a valid OTP (no reuse)', async () => {
    prisma.parent_verifications.findFirst.mockResolvedValue({
      id: 'v1',
      verification_code: '123456',
      expires_at: new Date(Date.now() + 60000),
      created_at: new Date(),
    });
    prisma.parent_verifications.update.mockResolvedValue({
      id: 'v1',
      expires_at: null,
      created_at: new Date(),
    });
    await service.validateOtp('u1', {
      parent_id: 'p1',
      student_id: 's1',
      code: '123456',
    });
    expect(prisma.parent_verifications.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'verified',
          verification_code: null,
          expires_at: null,
        }),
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
      service.validateOtp('u1', {
        parent_id: 'p1',
        student_id: 's1',
        code: '123456',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.parent_verifications.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'v1',
          tenant_id: 't1',
          parent_id: 'profile-parent-1',
          student_id: 's1',
          status: 'pending',
        }),
      }),
    );
  });
});
