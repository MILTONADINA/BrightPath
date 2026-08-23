import { PrismaService } from '../prisma/prisma.service';
import { UserConsentPurpose } from './dto/user-consent-history.dto';
import { UserConsentHistoryService } from './user-consent-history.service';

describe('UserConsentHistoryService', () => {
  const tx = { $queryRaw: jest.fn() };
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const service = new UserConsentHistoryService(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('binds history reads to the JWT user id', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'consent-1' }]);

    await expect(service.listOwn('jwt-user-id')).resolves.toEqual([
      { id: 'consent-1' },
    ]);

    const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
    expect(Array.from(strings).join(' ')).toContain('WHERE user_id =');
    expect(values).toContain('jwt-user-id');
  });

  it('appends every decision atomically with server-owned identity context', async () => {
    tx.$queryRaw
      .mockResolvedValueOnce([{ id: 'privacy-row' }])
      .mockResolvedValueOnce([{ id: 'terms-row' }]);

    await expect(
      service.recordOwn('jwt-user', 'jwt-tenant', '203.0.113.8', [
        {
          purpose: UserConsentPurpose.PRIVACY_POLICY,
          version: '2026-05-29',
          accepted: true,
        },
        {
          purpose: UserConsentPurpose.TERMS_OF_SERVICE,
          version: '2026-05-29',
          accepted: false,
        },
      ]),
    ).resolves.toEqual([{ id: 'privacy-row' }, { id: 'terms-row' }]);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    for (const [query] of tx.$queryRaw.mock.calls) {
      expect(query.strings.join(' ')).toContain(
        'INSERT INTO public.user_consents',
      );
      expect(query.values).toEqual(
        expect.arrayContaining(['jwt-user', 'jwt-tenant', '203.0.113.8']),
      );
    }
  });

  it('keeps pre-tenant signup consent nullable without accepting client identity', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ id: 'signup-row' }]);
    await service.recordOwn('jwt-user', null, null, [
      {
        purpose: UserConsentPurpose.PRIVACY_POLICY,
        version: '2026-05-29',
        accepted: true,
      },
    ]);
    const query = tx.$queryRaw.mock.calls[0][0];
    expect(query.values).toEqual(
      expect.arrayContaining(['jwt-user', null, 'privacy_policy']),
    );
  });
});
