import { IdentityModule } from './identity.module';
import { INVITATION_POLICY_PORTS } from './identity-invitation.ports';

jest.mock('../auth/role-grants/role-grant-invitation.ports', () => ({
  roleGrantInvitationPorts: jest.fn((prisma: unknown) => ({
    prisma,
    withinInviterCeiling: () => false,
  })),
}));

describe('IdentityModule', () => {
  it('binds invitation ports from the role-grant store', () => {
    const providers = Reflect.getMetadata(
      'providers',
      IdentityModule,
    ) as Array<{
      provide?: unknown;
      useFactory?: (prisma: unknown) => unknown;
    }>;
    const ports = providers.find((p) => p.provide === INVITATION_POLICY_PORTS);
    const prisma = { tag: 'prisma' };
    expect(ports?.useFactory?.(prisma)).toEqual({
      prisma,
      withinInviterCeiling: expect.any(Function),
      deliver: expect.any(Function),
    });
  });
});
