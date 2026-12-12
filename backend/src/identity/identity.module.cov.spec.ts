import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IdentityModule } from './identity.module';
import {
  INVITATION_POLICY_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';

jest.mock('../auth/role-grants/role-grant-invitation.ports', () => ({
  roleGrantInvitationPorts: jest.fn((prisma: unknown) => ({
    prisma,
    withinInviterCeiling: () => false,
    // The real role-grant ports carry the always-failing delivery; the module
    // must replace it with the configured binding.
    deliver: () => Promise.resolve('failed'),
  })),
}));

function factory(): (prisma: unknown) => InvitationPolicyPorts {
  const providers = Reflect.getMetadata('providers', IdentityModule) as Array<{
    provide?: unknown;
    useFactory?: (prisma: unknown) => InvitationPolicyPorts;
  }>;
  const ports = providers.find((p) => p.provide === INVITATION_POLICY_PORTS);
  if (!ports?.useFactory) throw new Error('missing invitation ports provider');
  return ports.useFactory;
}

const delivery = {
  invitationId: 'inv-1',
  tenantId: 'tenant-1',
  contactEmail: 'Invitee@Example.org',
  token: ['capture', 'probe', String(Date.now())].join('-'),
  expiresAt: new Date('2030-01-01T00:00:00Z'),
};

describe('IdentityModule', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('binds invitation ports from the role-grant store', () => {
    const prisma = { tag: 'prisma' };
    expect(factory()(prisma)).toEqual({
      prisma,
      withinInviterCeiling: expect.any(Function),
      deliver: expect.any(Function),
      inApp: true,
    });
  });

  it('INV-AUTHZ-044 invitation capture: the module-bound delivery reaches the capture file in development', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bp-capture-module-'));
    const file = join(dir, 'captured.jsonl');
    try {
      process.env = {
        ...saved,
        NODE_ENV: 'development',
        VERCEL: undefined,
        VERCEL_ENV: undefined,
        INVITATION_CAPTURE_ENABLED: 'true',
        INVITATION_CAPTURE_FILE: file,
      };
      const ports = factory()({ tag: 'prisma' });
      await expect(ports.deliver(delivery)).resolves.toBe('sent');
      const line = JSON.parse(readFileSync(file, 'utf8').trim()) as {
        invitation_id: string;
        token: string;
      };
      expect(line.invitation_id).toBe('inv-1');
      expect(line.token).toBe(delivery.token);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('INV-AUTHZ-044 invitation capture: without capture configured the module delivery still fails closed', async () => {
    process.env = {
      ...saved,
      NODE_ENV: 'development',
      INVITATION_CAPTURE_ENABLED: undefined,
    };
    const ports = factory()({ tag: 'prisma' });
    await expect(ports.deliver(delivery)).resolves.toBe('failed');
  });
});
