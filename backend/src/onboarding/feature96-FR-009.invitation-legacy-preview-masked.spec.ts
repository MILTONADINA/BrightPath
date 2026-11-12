import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { DECORATORS } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { InvitationPreviewBodyService } from './invitation-preview-body.service';
import {
  Feature96LegacyInvitationPreviewResponseDto,
  Feature96LegacyInvitationTokenParamDto,
  toInvitationPreview,
  toLegacyMaskedInvitationPreview,
} from './invitation-preview.helper';
import {
  INVITATION_INVALID_CODE,
  INVITATION_INVALID_MESSAGE,
} from './invitation-generic-failure.helper';
import {
  CLAIM_LOST,
  CROSS_TENANT_ACCOUNT,
  INVALID_ORGANIZATION,
  InvitationAcceptanceGuardError,
} from './onboarding-invitation-acceptance.guard';
import { INVITER_NO_LONGER_AUTHORIZED } from './onboarding-invitation-inviter-ceiling.helper';

process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'test-key-feature96';

const TOKEN = 'a'.repeat(64);
const FORBIDDEN_KEYS = ['username', 'display_name', 'email', 'status', 'expires_at'];

function previewPrisma(found: Record<string, unknown> | null, school = 'Hill School') {
  return {
    user_invitations_v2: { findFirst: jest.fn().mockResolvedValue(found) },
    organizations: { findFirst: jest.fn().mockResolvedValue({ name: school }) },
  };
}

function legacyController(prisma: unknown) {
  const previewService = new InvitationPreviewBodyService(prisma as never);
  const controller = new OnboardingInvitationsController(
    {} as never,
    {} as never,
    previewService,
  );
  return { controller, previewService };
}

const pendingRow = {
  id: 'inv-1',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  role: 'teacher',
  email: 'jane.doe@example.org',
  expires_at: new Date(Date.now() + 3_600_000),
};

describe('Feature 96 FR-009 / BR-05 (BP-INVITATION-REVOKE-001): legacy GET preview is masked and generic', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  it('a pending invitation shows school name, role label and a masked address only', async () => {
    const { controller } = legacyController(previewPrisma(pendingRow));
    const body = await controller.getInvitationByToken({ token: TOKEN });
    expect(body).toEqual({
      valid: true,
      role: 'teacher',
      school_name: 'Hill School',
      masked_email: 'j***@example.org',
    });
    for (const key of FORBIDDEN_KEYS) expect(body).not.toHaveProperty(key);
    expect(JSON.stringify(body)).not.toContain('jane.doe');
  });

  it('answers exactly the body-token preview shape minus the expiry', async () => {
    const prisma = previewPrisma(pendingRow);
    const { controller, previewService } = legacyController(prisma);
    const legacy = await controller.getInvitationByToken({ token: TOKEN });
    const post = await previewService.preview(TOKEN);
    const postWithoutExpiry: Record<string, unknown> = { ...post };
    delete postWithoutExpiry.expires_at;
    expect(legacy).toEqual(postWithoutExpiry);
  });

  it('looks up only pending, unexpired invitations by keyed digest (never the raw token)', async () => {
    const prisma = previewPrisma(null);
    const { controller } = legacyController(prisma);
    await controller.getInvitationByToken({ token: TOKEN });
    const where = prisma.user_invitations_v2.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ status: 'pending' });
    expect(where.expires_at).toHaveProperty('gt');
    expect(where.invitation_token).not.toBe(TOKEN);
  });

  it('unknown, revoked, expired, accepted and internal-error links answer one byte-identical generic body', async () => {
    // Revoked/expired/accepted rows are excluded by the WHERE clause, so the
    // database answers null for each of them exactly like an unknown token.
    const causes = ['unknown', 'revoked', 'expired', 'accepted', 're-issued'];
    const bodies = await Promise.all(
      causes.map(() => legacyController(previewPrisma(null)).controller.getInvitationByToken({ token: TOKEN })),
    );
    const failing = {
      user_invitations_v2: { findFirst: jest.fn().mockRejectedValue(new Error('db down')) },
      organizations: { findFirst: jest.fn() },
    };
    bodies.push(await legacyController(failing).controller.getInvitationByToken({ token: TOKEN }));

    const expected = JSON.stringify({ valid: false, code: INVITATION_INVALID_CODE });
    for (const body of bodies) expect(JSON.stringify(body)).toBe(expected);

    const post = await new InvitationPreviewBodyService(previewPrisma(null) as never).preview(TOKEN);
    expect(JSON.stringify(bodies[0])).toBe(JSON.stringify(post));
  });

  it('the allowlist mapper drops any field it does not name', () => {
    const leaky = {
      valid: true,
      role: 'teacher',
      school_name: null,
      masked_email: 'j***@example.org',
      expires_at: new Date(),
      email: 'jane.doe@example.org',
      username: 'jdoe',
      display_name: 'Jane Doe',
      status: 'pending',
    } as never;
    expect(toLegacyMaskedInvitationPreview(leaky)).toEqual({
      valid: true,
      role: 'teacher',
      school_name: null,
      masked_email: 'j***@example.org',
    });
    expect(
      toLegacyMaskedInvitationPreview({ valid: false, code: 'X', expires_at: new Date() } as never),
    ).toEqual({ valid: false, code: INVITATION_INVALID_CODE });
  });

  it('the deprecated service projection is masked too', () => {
    const body = toInvitationPreview({ role: 'teacher', email: 'jane.doe@example.org' });
    expect(body.masked_email).toBe('j***@example.org');
    for (const key of FORBIDDEN_KEYS) expect(body).not.toHaveProperty(key);
  });

  it('keeps the brute-force throttle, no-store and no-referrer on the legacy route', () => {
    const handler = OnboardingInvitationsController.prototype.getInvitationByToken;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(60000);
    const headers: Array<{ name: string; value: string }> =
      Reflect.getMetadata('__headers__', handler) ?? [];
    expect(headers).toEqual(
      expect.arrayContaining([
        { name: 'Cache-Control', value: 'no-store' },
        { name: 'Referrer-Policy', value: 'no-referrer' },
      ]),
    );
  });

  it('documents the masked response DTO in Swagger and marks the route deprecated', () => {
    const handler = OnboardingInvitationsController.prototype.getInvitationByToken;
    const responses = Reflect.getMetadata(DECORATORS.API_RESPONSE, handler);
    expect(responses['200'].type).toBe(Feature96LegacyInvitationPreviewResponseDto);
    expect(Reflect.getMetadata(DECORATORS.API_OPERATION, handler)).toMatchObject({
      deprecated: true,
    });
  });

  it('validates the path token with the same rules as the body-token DTO', async () => {
    const ok = await validate(plainToInstance(Feature96LegacyInvitationTokenParamDto, { token: TOKEN }));
    expect(ok).toHaveLength(0);
    for (const token of ['short', 'x'.repeat(129), `${'a'.repeat(40)}/../x`, `${'a'.repeat(40)}%20`]) {
      const errors = await validate(plainToInstance(Feature96LegacyInvitationTokenParamDto, { token }));
      expect(errors.length).toBeGreaterThan(0);
    }
  });
});

describe('Feature 96 FR-009 / US-96.3: POST /onboarding/invitation/accept answers one generic failure for every invalid cause', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  const user = { sub: 'subject-a', email: 'jane@example.org', tenant_id: undefined };
  const generic = JSON.stringify({ success: false, error: INVITATION_INVALID_MESSAGE });

  function service(found: Record<string, unknown> | null, txError?: Error) {
    const prisma = {
      user_invitations_v2: { findFirst: jest.fn().mockResolvedValue(found) },
      $transaction: jest.fn().mockImplementation(() =>
        txError ? Promise.reject(txError) : Promise.resolve(undefined),
      ),
    };
    return { prisma, svc: new OnboardingInvitationAcceptanceService(prisma as never) };
  }

  const row = (over: Record<string, unknown> = {}) => ({
    id: 'inv-1',
    tenant_id: 'tenant-1',
    organization_id: 'org-1',
    role: 'teacher',
    email: 'jane@example.org',
    expires_at: new Date(Date.now() + 3_600_000),
    ...over,
  });

  it('BP-BLUEPRINT-0469-R03-AC-001 unknown, expired, swapped-subject and other-tenant links fail identically and write nothing', async () => {
    const cases = [
      service(null),
      service(row({ expires_at: new Date(Date.now() - 1000) })),
      service(row({ email: 'invitee@example.org' })),
    ];
    const bodies = await Promise.all(
      cases.map(({ svc }) => svc.acceptInvitation(user, { invitationToken: TOKEN } as never)),
    );
    const otherTenant = service(row());
    bodies.push(
      await otherTenant.svc.acceptInvitation(
        { ...user, tenant_id: 'tenant-2' },
        { invitationToken: TOKEN } as never,
      ),
    );
    for (const body of bodies) expect(JSON.stringify(body)).toBe(generic);
    for (const { prisma } of [...cases, otherTenant]) {
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  });

  it('guard refusals inside the claim transaction answer the same generic body', async () => {
    const guardMessages = [CLAIM_LOST, CROSS_TENANT_ACCOUNT, INVALID_ORGANIZATION, INVITER_NO_LONGER_AUTHORIZED];
    for (const message of guardMessages) {
      const { svc } = service(row(), new InvitationAcceptanceGuardError(message));
      const body = await svc.acceptInvitation(user, { invitationToken: TOKEN } as never);
      expect(JSON.stringify(body)).toBe(generic);
      expect(JSON.stringify(body)).not.toContain(message);
    }
  });

  it('an internal failure never echoes driver text, tenant ids or the token', async () => {
    const { svc } = service(row(), new Error(`Invalid prisma invocation tenant_id=tenant-1 token=${TOKEN}`));
    const body = await svc.acceptInvitation(user, { invitationToken: TOKEN } as never);
    expect(body).toMatchObject({ success: false });
    expect(JSON.stringify(body)).not.toContain('tenant-1');
    expect(JSON.stringify(body)).not.toContain(TOKEN);
    expect(JSON.stringify(body)).not.toContain('prisma');
  });

  it('keeps a throttle on the accept route', () => {
    const handler = OnboardingInvitationsController.prototype.acceptInvitation;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
  });
});
