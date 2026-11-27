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

  // features/feature-09 FR-003: an 'emergency' intent on an ordinary SMS broadcast no
  // longer relaxes consent; it is refused before any recipient lookup, whatever the
  // state of the consent sources.
  const fail = (m: string) => () => Promise.reject(new Error(m));
  const ok = (rows: unknown[]) => () => Promise.resolve(rows);
  it.each([
    [
      'the ledger fails',
      fail('consent ledger unavailable'),
      ok([{ user_id: 'user-1' }]),
    ],
    ['the channel lookup fails', ok([]), fail('message opt-ins unavailable')],
    [
      'both lookups fail',
      fail('consent ledger unavailable'),
      fail('message opt-ins unavailable'),
    ],
  ])(
    'refuses an emergency-marked broadcast when %s (FR-003)',
    async (_label, ledger, channel) => {
      const sources = { ledger: ledger(), channel: channel() };
      // The refusal happens before any lookup, so neither source is ever awaited.
      sources.ledger.catch(() => undefined);
      sources.channel.catch(() => undefined);
      const prisma = prismaWith(sources);

      await expect(
        dropExplicitSmsOptOuts(prisma, 'tenant-1', recipients, 'emergency'),
      ).rejects.toThrow('SMS_EMERGENCY_INTENT_NOT_ADMITTED');
    },
  );
});
