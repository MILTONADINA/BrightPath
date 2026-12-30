import { listAuthorizedRelationshipConversationRecipientIds } from '../../messages/conversation-recipient-directory.helper';
import {
  currentRecipients,
  senderStillAuthorized,
} from './message-audience-revalidate.helper';
import { resolveMessageSenderScope } from './message-audience-access.helper';
import {
  currentClassRecipientIds,
  isSenderAssignedToClass,
} from './message-class-audience.helper';

jest.mock('../../messages/conversation-recipient-directory.helper');
jest.mock('./message-class-audience.helper');
jest.mock('./message-audience-access.helper', () => ({
  ...jest.requireActual('./message-audience-access.helper'),
  resolveMessageSenderScope: jest.fn(),
}));

const base = {
  tenant_id: 't-1',
  organization_id: 's-1',
  sender_user_id: 'sender',
  target_class_id: null as string | null,
};
const prisma = { user_roles: { findMany: jest.fn() } } as never;
const userRoles = (prisma as unknown as { user_roles: { findMany: jest.Mock } })
  .user_roles;

describe('currentRecipients', () => {
  beforeEach(() => jest.clearAllMocks());

  it('answers nobody without a query for an empty candidate list', async () => {
    const out = await currentRecipients(
      prisma,
      { ...base, kind: 'direct' },
      [],
    );
    expect(out.size).toBe(0);
    expect(
      listAuthorizedRelationshipConversationRecipientIds,
    ).not.toHaveBeenCalled();
  });

  it('delegates a class snapshot to the class audience with tenant and school', async () => {
    (currentClassRecipientIds as jest.Mock).mockResolvedValue(new Set(['u1']));
    const out = await currentRecipients(
      prisma,
      { ...base, kind: 'class', target_class_id: 'c-1' },
      ['u1', 'u2'],
    );
    expect([...out]).toEqual(['u1']);
    expect(currentClassRecipientIds).toHaveBeenCalledWith(
      prisma,
      { tenantId: 't-1', organizationId: 's-1', classId: 'c-1' },
      ['u1', 'u2'],
    );
  });

  it('keeps direct recipients related to the sender AND holding a role in the school', async () => {
    (
      listAuthorizedRelationshipConversationRecipientIds as jest.Mock
    ).mockResolvedValue(['u1', 'u2']);
    userRoles.findMany.mockResolvedValue([{ user_id: 'u1' }]);
    const out = await currentRecipients(prisma, { ...base, kind: 'direct' }, [
      'u1',
      'u2',
      'u3',
    ]);
    expect([...out]).toEqual(['u1']);
    expect(
      listAuthorizedRelationshipConversationRecipientIds,
    ).toHaveBeenCalledWith(prisma, 't-1', 'sender', ['u1', 'u2', 'u3']);
    expect(userRoles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          user_id: { in: ['u1', 'u2'] },
          OR: [{ organization_id: 's-1' }, { organization_id: null }],
        },
        take: 2,
      }),
    );
  });

  it('skips the role query when no direct recipient is related', async () => {
    (
      listAuthorizedRelationshipConversationRecipientIds as jest.Mock
    ).mockResolvedValue([]);
    const out = await currentRecipients(prisma, { ...base, kind: 'direct' }, [
      'u1',
    ]);
    expect(out.size).toBe(0);
    expect(userRoles.findMany).not.toHaveBeenCalled();
  });

  it('answers nobody for a group (no group rules exist)', async () => {
    const out = await currentRecipients(prisma, { ...base, kind: 'group' }, [
      'u1',
    ]);
    expect(out.size).toBe(0);
  });

  it('answers nobody for a class snapshot with no class', async () => {
    const out = await currentRecipients(prisma, { ...base, kind: 'class' }, [
      'u1',
    ]);
    expect(out.size).toBe(0);
    expect(currentClassRecipientIds).not.toHaveBeenCalled();
  });
});

describe('senderStillAuthorized', () => {
  const covering = { tenantWide: false, organizationIds: ['s-1'] };
  beforeEach(() => jest.clearAllMocks());

  it('refuses a kind with no send operation without resolving a scope', async () => {
    expect(
      await senderStillAuthorized(prisma, { ...base, kind: 'bogus' }),
    ).toBe(false);
    expect(resolveMessageSenderScope).not.toHaveBeenCalled();
  });

  it('refuses when the sender scope no longer covers the school', async () => {
    (resolveMessageSenderScope as jest.Mock).mockResolvedValue({
      tenantWide: false,
      organizationIds: ['other'],
    });
    expect(
      await senderStillAuthorized(prisma, { ...base, kind: 'direct' }),
    ).toBe(false);
  });

  it('keeps a direct sender who still holds the grant in the school', async () => {
    (resolveMessageSenderScope as jest.Mock).mockResolvedValue(covering);
    expect(
      await senderStillAuthorized(prisma, { ...base, kind: 'direct' }),
    ).toBe(true);
    expect(resolveMessageSenderScope).toHaveBeenCalledWith(
      prisma,
      't-1',
      'sender',
      expect.anything(),
    );
  });

  it('refuses a group sender even with scope', async () => {
    (resolveMessageSenderScope as jest.Mock).mockResolvedValue(covering);
    expect(
      await senderStillAuthorized(prisma, { ...base, kind: 'group' }),
    ).toBe(false);
  });

  it('refuses a class sender when the snapshot has no class', async () => {
    (resolveMessageSenderScope as jest.Mock).mockResolvedValue(covering);
    expect(
      await senderStillAuthorized(prisma, { ...base, kind: 'class' }),
    ).toBe(false);
    expect(isSenderAssignedToClass).not.toHaveBeenCalled();
  });

  it('requires the class assignment for a class sender', async () => {
    (resolveMessageSenderScope as jest.Mock).mockResolvedValue(covering);
    (isSenderAssignedToClass as jest.Mock).mockResolvedValue(false);
    const snap = { ...base, kind: 'class', target_class_id: 'c-1' };
    expect(await senderStillAuthorized(prisma, snap)).toBe(false);
    (isSenderAssignedToClass as jest.Mock).mockResolvedValue(true);
    expect(await senderStillAuthorized(prisma, snap)).toBe(true);
    expect(isSenderAssignedToClass).toHaveBeenCalledWith(
      prisma,
      { tenantId: 't-1', organizationId: 's-1', classId: 'c-1' },
      'sender',
    );
  });
});
