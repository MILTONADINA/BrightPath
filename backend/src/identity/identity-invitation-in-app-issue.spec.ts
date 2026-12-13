import { HEADERS_METADATA } from '@nestjs/common/constants';
import { unitPrisma } from '../auth/role-grants/role-grants.spec-helper';
import { mockPrismaTransaction } from '../common/testing/prisma-sql.spec-helper';
import {
  issueIdentityInvitation,
  writePendingInvitation,
} from './identity-invitation-issue.helper';
import { IdentityInvitationsController } from './identity-invitations.controller';
import { PlatformAdministratorInvitationsController } from './platform-administrator-invitations.controller';
import { IdentityInvitationIssuedWithLinkDto } from './dto/identity-invitation.dto';
import {
  RESPONSE_DTO_KEY,
  declaredResponseKeys,
} from '../common/validation/response-projection';

/**
 * INV-SEC-218: the one-time invitation link is returned to the authenticated
 * issuer in the response of the issuing call only: never on replay, never in
 * an audit row, with Cache-Control: no-store.
 */
jest.mock('./identity-invitation-token.helper', () => ({
  digestInvitationContact: jest.fn(() => 'contact-digest'),
  hashInvitationToken: jest.fn(() => 'token-hash'),
  issueInvitationToken: jest.fn(() => 'CANARYTOKEN'),
}));
jest.mock('./identity-ceremony.config', () => ({
  requireIdentityCeremonyConfig: jest.fn(() => ({})),
  invitationExpiresAt: jest.fn(() => new Date('2026-06-01T00:00:00.000Z')),
}));
jest.mock('./identity-invitation-issue-policy.helper', () => ({
  assertInvitationQuota: jest.fn(),
  invitationNotIssued: jest.fn(() => new Error('not issued')),
}));
jest.mock('./learner-relationship-write.helper', () => ({
  relationshipRequestDigest: jest.fn(() => 'digest-1'),
  isUniqueViolation: () => false,
}));

const ctx = {
  tenantId: 'tenant-1',
  actorUserId: 'actor-1',
  scope: { tenantWide: true, organizationIds: [] as string[] },
  now: new Date('2026-01-01T00:00:00.000Z'),
};
const body = {
  intent_id: 'idem-test-1',
  organization_id: 'org-1',
  contact_email: 'ada@school.example',
  capability_ceiling_ref: 'ceil-1',
};
const created = {
  id: 'inv-3',
  state: 'pending',
  expires_at: new Date('2026-06-01T00:00:00.000Z'),
  version: 1,
};
const ORIGIN = 'https://portal.example';

function ports() {
  return {
    withinInviterCeiling: jest.fn().mockResolvedValue(true),
    separationOfDutyClear: jest.fn().mockResolvedValue(true),
    deliver: jest.fn().mockResolvedValue('sent'),
    grantOnAcceptance: jest.fn(),
  };
}

function freshPrisma(prior: unknown = null) {
  const tx = {
    identity_invitations: { create: jest.fn().mockResolvedValue(created) },
    audit_logs: { create: jest.fn() },
  };
  const prisma = unitPrisma();
  Object.assign(prisma.identity_invitations, tx.identity_invitations, {
    findFirst: jest.fn().mockResolvedValue(prior),
  });
  Object.assign(prisma.audit_logs, tx.audit_logs);
  mockPrismaTransaction(prisma, async (work) => work(prisma));
  return { tx, prisma };
}

describe('INV-SEC-218 in-app invitation link in the issue response', () => {
  it('refuses a pending write with neither contact nor copied digest before any write', async () => {
    const { prisma, tx } = freshPrisma();
    const { contact_email: _contact, ...withoutContact } = body;
    await expect(
      writePendingInvitation(prisma, ctx, withoutContact, {
        token: 'test-token-1',
        expiresAt: created.expires_at,
        digest: 'digest-1',
        relationshipId: null,
      }),
    ).rejects.toThrow(
      'A pending invitation needs a contact or a contact digest',
    );
    expect(tx.identity_invitations.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('returns the fragment link once on first issue', async () => {
    const { prisma } = freshPrisma();
    const out = await issueIdentityInvitation(
      { prisma, ports: ports(), linkOrigin: ORIGIN },
      ctx,
      body,
    );
    expect(out).toEqual({
      id: 'inv-3',
      state: 'pending',
      expires_at: '2026-06-01T00:00:00.000Z',
      version: 1,
      setup_link: `${ORIGIN}/accept#t=CANARYTOKEN&purpose=setup`,
      link_shown: true,
    });
  });

  it('never returns a link on replay of the same intent', async () => {
    const { prisma } = freshPrisma({ ...created, request_digest: 'digest-1' });
    const out = await issueIdentityInvitation(
      { prisma, ports: ports(), linkOrigin: ORIGIN },
      ctx,
      body,
    );
    expect(out.link_shown).toBe(false);
    expect(out).not.toHaveProperty('setup_link');
    expect(JSON.stringify(out)).not.toContain('CANARYTOKEN');
  });

  it('returns no link without a configured origin', async () => {
    const { prisma } = freshPrisma();
    const out = await issueIdentityInvitation(
      { prisma, ports: ports() },
      ctx,
      body,
    );
    expect(out.link_shown).toBe(false);
    expect(out).not.toHaveProperty('setup_link');
  });

  it('keeps the token out of audit rows and the row data', async () => {
    const { prisma, tx } = freshPrisma();
    await issueIdentityInvitation(
      { prisma, ports: ports(), linkOrigin: ORIGIN },
      ctx,
      body,
    );
    expect(JSON.stringify(tx.audit_logs.create.mock.calls)).not.toContain(
      'CANARYTOKEN',
    );
    expect(
      JSON.stringify(tx.identity_invitations.create.mock.calls),
    ).not.toContain('CANARYTOKEN');
  });

  it('sends Cache-Control: no-store on the issuing route', () => {
    const headers = Reflect.getMetadata(
      HEADERS_METADATA,
      IdentityInvitationsController.prototype.issue,
    ) as Array<{ name: string; value: string }> | undefined;
    expect(headers).toEqual(
      expect.arrayContaining([{ name: 'Cache-Control', value: 'no-store' }]),
    );
  });

  it('projects both issuing routes onto a DTO that declares the link', () => {
    expect(declaredResponseKeys(IdentityInvitationIssuedWithLinkDto)).toEqual(
      expect.arrayContaining(['setup_link', 'link_shown']),
    );
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        PlatformAdministratorInvitationsController.prototype.issue,
      ),
    ).toBe(IdentityInvitationIssuedWithLinkDto);
    const platformHeaders = Reflect.getMetadata(
      HEADERS_METADATA,
      PlatformAdministratorInvitationsController.prototype.issue,
    ) as Array<{ name: string; value: string }> | undefined;
    expect(platformHeaders).toEqual(
      expect.arrayContaining([{ name: 'Cache-Control', value: 'no-store' }]),
    );
  });
});
