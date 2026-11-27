import { APP_ROLES } from '../auth/app-roles';
import {
  InvitationAcceptanceGuardError,
  validateInvitationOrganization,
} from './onboarding-invitation-acceptance.guard';
import {
  assertReissuable,
  createReissuedInvitation,
  loadReissueSource,
} from './invitation-reissue.helper';

jest.mock('./onboarding-invitation-acceptance.guard', () => ({
  InvitationAcceptanceGuardError: class InvitationAcceptanceGuardError extends Error {},
  validateInvitationOrganization: jest.fn(),
}));

const validate = validateInvitationOrganization as jest.Mock;
const invitation = {
  id: 'inv-1',
  tenant_id: 't1',
  organization_id: 'org-1',
  role: APP_ROLES.OWNER,
} as never;

describe('invitation reissue helpers', () => {
  it('loads the binding and refuses a row with no email', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        email: 'ada@example.com',
        username: 'ada',
        display_name: 'Ada',
        phone: null,
        department_id: null,
        class_id: null,
      });
    const prisma = { user_invitations_v2: { findFirst } } as never;
    await expect(loadReissueSource(prisma, invitation)).rejects.toBeDefined();
    await expect(loadReissueSource(prisma, invitation)).resolves.toMatchObject({
      email: 'ada@example.com',
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'inv-1', tenant_id: 't1', organization_id: 'org-1' },
      }),
    );
  });

  it('refuses an unsupported role or a missing school, and rethrows other errors', async () => {
    const orgs = { organizations: {} } as never;
    await expect(
      assertReissuable(orgs, { ...invitation, role: 'teacher' }),
    ).rejects.toBeDefined();
    validate.mockRejectedValueOnce(new InvitationAcceptanceGuardError('no'));
    await expect(assertReissuable(orgs, invitation)).rejects.toBeDefined();
    validate.mockRejectedValueOnce(new Error('db down'));
    await expect(assertReissuable(orgs, invitation)).rejects.toThrow('db down');
    validate.mockResolvedValueOnce(undefined);
    await expect(assertReissuable(orgs, invitation)).resolves.toBeUndefined();
  });

  it('creates a new pending row and returns its version', async () => {
    const create = jest.fn().mockResolvedValue({
      id: 'inv-2',
      expires_at: new Date('2026-02-01T00:00:00Z'),
      updated_at: new Date('2026-01-01T00:00:00Z'),
    });
    const created = await createReissuedInvitation(
      { user_invitations_v2: { create } } as never,
      { actorId: 'u1' } as never,
      invitation,
      {
        email: 'ada@example.com',
        username: 'ada',
        display_name: 'Ada',
        phone: null,
        department_id: null,
        class_id: null,
      },
      'token-hash-test',
      new Date('2026-02-01T00:00:00Z'),
    );
    expect(created.id).toBe('inv-2');
    expect(created.version).toEqual(expect.any(String));
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 't1',
          organization_id: 'org-1',
          status: 'pending',
          invitation_token: 'token-hash-test',
        }),
      }),
    );
  });
});
