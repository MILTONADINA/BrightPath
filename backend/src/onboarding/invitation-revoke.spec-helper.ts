import { InvitationRevokeService } from './invitation-revoke.service';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '88888888-8888-4888-8888-888888888888';
export const INVITATION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const INTENT = '99999999-9999-4999-8999-999999999999';
export const UPDATED_AT = new Date('2026-11-10T10:00:00.000Z');
export const BASE_VERSION = String(UPDATED_AT.getTime());

export const INVITEE_EMAIL = 'jane.doe@example.org';
export const INVITEE_NAME = 'Jane Doe';
export const INVITEE_TOKEN = 'f'.repeat(64);

export interface RevokePrismaOptions {
  roles?: Array<{ role: string; organization_id: string | null }>;
  invitation?: Record<string, unknown> | null;
  replay?: Record<string, unknown> | null;
  casWins?: boolean;
}

export function pendingInvitation(overrides: Record<string, unknown> = {}) {
  return {
    id: INVITATION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role: 'teacher',
    status: 'pending',
    expires_at: new Date(Date.now() + 60 * 60 * 1000),
    updated_at: UPDATED_AT,
    invitation_token: 'digest-of-token',
    ...overrides,
  };
}

/** Prisma double for the revoke path; records every write for assertions. */
export function revokePrisma(opts: RevokePrismaOptions = {}) {
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue(
        opts.casWins === false
          ? []
          : [{ version: BigInt(UPDATED_AT.getTime() + 5) }],
      ),
    invitation_revocations: { create: jest.fn().mockResolvedValue({}) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: { create: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    profiles: { update: jest.fn() },
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roles ?? [{ role: 'admin', organization_id: SCHOOL }],
        ),
    },
    user_invitations_v2: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.invitation === undefined ? pendingInvitation() : opts.invitation,
        ),
    },
    invitation_revocations: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx, service: new InvitationRevokeService(prisma as never) };
}

export const revokeBody = {
  intent_id: INTENT,
  base_version: BASE_VERSION,
  reason_class: 'wrong_recipient' as const,
};

export const actor = { tenantId: TENANT, actorId: ACTOR };
