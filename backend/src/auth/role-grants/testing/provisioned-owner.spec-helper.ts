/**
 * Operator provisioning, platform invitation and acceptance with the product's
 * own helpers; only invitation delivery is a sandbox.
 */
import { randomUUID } from 'node:crypto';
import { acceptIdentityInvitation } from '../../../identity/identity-invitation-accept.helper';
import { requireIdentityCeremonyConfig } from '../../../identity/identity-ceremony.config';
import type { InvitationPolicyPorts } from '../../../identity/identity-invitation.ports';
import type { DomainPersistenceProvisionTenantDto } from '../../../domain-persistence/dto/domain-persistence-provision.dto';
import { issuePlatformAdministratorInvitation } from '../../../identity/platform-administrator-invitation.helper';
import {
  writeProvisioningAggregate,
  requireCountryPreset,
} from '../../../domain-persistence/tenant-provisioning-aggregate.helper';
import { createProvisioningIntent } from '../../../domain-persistence/tenant-provisioning-intent.helper';
import {
  bootstrapOwnerHash,
  writeOwnerInvitation,
} from '../../../domain-persistence/tenant-provisioning-owner-invitation.helper';
import type { PrismaService } from '../../../prisma/prisma.service';
import { bootstrapFirstPlatformOperator } from '../platform-operator-bootstrap.helper';
import { roleGrantInvitationPorts } from '../role-grant-invitation.ports';
import { providerSubject } from './tenant-owner.spec-helper';

const ORIGIN = 'https://portal.example';

/** The ceremony settings acceptance reads; set them before provisioning. */
export const PROVISIONING_ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
  BFF_SETUP_LINK_SECONDS: String(72 * 3600),
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

export interface ProvisioningWorld {
  prisma: PrismaService;
  /** A bootstrapped platform operator. */
  operator: string;
}

export async function provisioningWorld(
  prisma: PrismaService,
): Promise<ProvisioningWorld> {
  const person = await providerSubject(prisma);
  await profileFor(prisma, person);
  const boot = await bootstrapFirstPlatformOperator(prisma, {
    principalId: person.id,
    reason: 'fixture operator',
  });
  if (!boot.ok) throw new Error('the fixture operator was not bootstrapped');
  return { prisma, operator: person.id };
}

/** The tenant-less profile the setup step creates before acceptance. */
function profileFor(
  prisma: PrismaService,
  person: { id: string; email: string },
) {
  return prisma.profiles.create({
    data: {
      id: person.id,
      email: person.email,
      full_name: 'Fixture Person',
      status: 'active',
    },
  });
}

export function sandboxPorts(
  prisma: PrismaService,
  inApp = false,
): InvitationPolicyPorts {
  return {
    ...roleGrantInvitationPorts(prisma),
    // Sandbox delivery: the existing port shape, no provider.
    deliver: () => Promise.resolve('sent'),
    ...(inApp ? { inApp: true } : {}),
  };
}

/** Operator provisioning with the product's helpers, one transaction. */
export async function provision(
  { prisma, operator }: ProvisioningWorld,
  ownerEmail: string,
) {
  const intentId = randomUUID();
  const now = new Date();
  const dto: DomainPersistenceProvisionTenantDto = {
    owner_contact_email: ownerEmail,
    country_code: 'KE',
    institution_type: 'secondary',
    institution_name: `Provisioned ${intentId.slice(0, 8)}`,
    legal_ack: true,
    topology: 'STANDALONE',
    intent_id: intentId,
  };
  const intent = await createProvisioningIntent(prisma, {
    dto,
    subjectHash: bootstrapOwnerHash(ownerEmail),
    digest: 'a'.repeat(64),
    operatorId: operator,
    now,
  });
  const preset = await requireCountryPreset(prisma, 'KE');
  const ports = sandboxPorts(prisma);
  const written = await prisma.$transaction(async (tx) => {
    const aggregate = await writeProvisioningAggregate(tx, {
      intentRowId: intent.id,
      intentId,
      dto,
      preset,
    });
    const [organizationId] = aggregate.organizationIds;
    const invitation = await writeOwnerInvitation(tx, ports, {
      tenantId: aggregate.tenantId,
      organizationId,
      operatorId: operator,
      intentId,
      contactEmail: ownerEmail,
      now,
      config: requireIdentityCeremonyConfig(),
    });
    return { tenantId: aggregate.tenantId, organizationId, invitation };
  });
  return written;
}

/** The operator's one-time link for an administrator of that leaf. */
export async function platformInvite(
  { prisma, operator }: ProvisioningWorld,
  target: { tenantId: string; organizationId: string },
  email: string,
): Promise<string> {
  const issued = await issuePlatformAdministratorInvitation(
    { prisma, ports: sandboxPorts(prisma, true), linkOrigin: ORIGIN },
    { principalId: operator, impersonated: false, aal2: true },
    target.tenantId,
    {
      intent_id: randomUUID(),
      leaf_school_id: target.organizationId,
      contact_email: email,
    },
  );
  const link = 'setup_link' in issued ? String(issued.setup_link) : '';
  return new URLSearchParams(new URL(link).hash.slice(1)).get('t') ?? '';
}

export async function accept(
  { prisma }: ProvisioningWorld,
  token: string,
  email: string,
): Promise<string> {
  const person = await providerSubject(prisma, email);
  await profileFor(prisma, person);
  await acceptIdentityInvitation(
    { prisma, ports: sandboxPorts(prisma), refusalFloorMs: 0 },
    {
      subjectId: person.id,
      tenantId: null,
      verifiedEmail: email,
      now: new Date(),
    },
    { token, intent_id: randomUUID() },
  );
  return person.id;
}
