import { currentRecipients } from './message-audience-revalidate.helper';
import {
  filterCurrentlyEntitled,
  recipientOrganizationIds,
} from './message-inbox-scope.helper';

jest.mock('./message-audience-revalidate.helper', () => ({
  currentRecipients: jest.fn(),
}));

describe('message inbox scope', () => {
  it('unions role schools and guardian-linked learner schools', async () => {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { organization_id: 'org-1' },
            { organization_id: 'org-1' },
          ]),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ organization_id: 'org-2' }]),
    };
    await expect(
      recipientOrganizationIds(prisma as never, 'tenant-1', 'user-1'),
    ).resolves.toEqual(['org-1', 'org-2']);
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'user-1',
        }),
      }),
    );
  });

  it('drops a snapshot the caller is no longer entitled to', async () => {
    (currentRecipients as jest.Mock).mockImplementation(
      async (_prisma: unknown, snapshot: { id: string }) => {
        const allowed = new Set(snapshot.id === 'snap-1' ? ['user-1'] : []);
        return allowed;
      },
    );
    const rows = [
      {
        snapshot: {
          id: 'snap-1',
          tenant_id: 't',
          organization_id: 'o',
          kind: 'class',
          sender_user_id: 's',
          target_class_id: null,
        },
      },
      {
        snapshot: {
          id: 'snap-1',
          tenant_id: 't',
          organization_id: 'o',
          kind: 'class',
          sender_user_id: 's',
          target_class_id: null,
        },
      },
      {
        snapshot: {
          id: 'snap-2',
          tenant_id: 't',
          organization_id: 'o',
          kind: 'class',
          sender_user_id: 's',
          target_class_id: null,
        },
      },
    ];
    const kept = await filterCurrentlyEntitled({} as never, 'user-1', rows);
    expect(kept).toHaveLength(2);
    expect(currentRecipients).toHaveBeenCalledTimes(2);
  });
});
