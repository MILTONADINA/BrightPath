import { PrismaService } from '../../prisma/prisma.service';
import { dropExplicitSmsOptOuts } from './sms-consent.helper';

const recipients = [
  {
    phone: '+254700000001',
    name: 'Linked Guardian',
    userId: 'user-1',
  },
  {
    phone: '+254700000002',
    name: 'Second Linked Guardian',
    userId: 'user-2',
  },
  {
    phone: '+254700000003',
    name: 'Unlinked Guardian',
    userId: null,
  },
];

function prismaWith(overrides: {
  ledger?: Promise<unknown>;
  channel?: Promise<unknown>;
}) {
  return {
    $queryRaw: jest
      .fn()
      .mockReturnValue(overrides.ledger ?? Promise.resolve([])),
    message_opt_ins: {
      findMany: jest
        .fn()
        .mockReturnValue(overrides.channel ?? Promise.resolve([])),
    },
  } as unknown as PrismaService;
}

describe('dropExplicitSmsOptOuts consent lookup failures', () => {
  it('fails closed for linked recipients on a routine ledger lookup failure', async () => {
    const prisma = prismaWith({
      ledger: Promise.reject(new Error('consent ledger unavailable')),
    });

    const result = await dropExplicitSmsOptOuts(prisma, 'tenant-1', recipients);

    // Secondary consent rows are keyed by user_id, so an unlinked guardian is
    // still safe while the linked guardian's current consent is unknowable.
    expect(result).toEqual([
      { phone: '+254700000003', name: 'Unlinked Guardian' },
    ]);
  });

  it('fails closed for linked recipients on a routine channel lookup failure', async () => {
    const prisma = prismaWith({
      channel: Promise.reject(new Error('message opt-ins unavailable')),
    });

    const result = await dropExplicitSmsOptOuts(
      prisma,
      'tenant-1',
      recipients,
      'routine',
    );

    expect(result).toEqual([
      { phone: '+254700000003', name: 'Unlinked Guardian' },
    ]);
  });

  it('an emergency still honors a channel opt-out when the ledger fails', async () => {
    const prisma = prismaWith({
      ledger: Promise.reject(new Error('consent ledger unavailable')),
      channel: Promise.resolve([{ user_id: 'user-1' }]),
    });

    const result = await dropExplicitSmsOptOuts(
      prisma,
      'tenant-1',
      recipients,
      'emergency',
    );

    expect(result).toEqual([
      { phone: '+254700000002', name: 'Second Linked Guardian' },
      { phone: '+254700000003', name: 'Unlinked Guardian' },
    ]);
  });

  it('an emergency still honors a ledger revocation when channel lookup fails', async () => {
    const prisma = prismaWith({
      ledger: Promise.resolve([
        { user_id: 'user-1', revoked_at: new Date('2026-01-01') },
      ]),
      channel: Promise.reject(new Error('message opt-ins unavailable')),
    });

    const result = await dropExplicitSmsOptOuts(
      prisma,
      'tenant-1',
      recipients,
      'emergency',
    );

    expect(result).toEqual([
      { phone: '+254700000002', name: 'Second Linked Guardian' },
      { phone: '+254700000003', name: 'Unlinked Guardian' },
    ]);
  });

  it('fails open for unknown consent only when both lookups fail in an emergency', async () => {
    const prisma = prismaWith({
      ledger: Promise.reject(new Error('consent ledger unavailable')),
      channel: Promise.reject(new Error('message opt-ins unavailable')),
    });

    const result = await dropExplicitSmsOptOuts(
      prisma,
      'tenant-1',
      recipients,
      'emergency',
    );

    expect(result).toEqual([
      { phone: '+254700000001', name: 'Linked Guardian' },
      { phone: '+254700000002', name: 'Second Linked Guardian' },
      { phone: '+254700000003', name: 'Unlinked Guardian' },
    ]);
  });
});
