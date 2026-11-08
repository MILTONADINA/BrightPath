import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';

/**
 * Reproduction (candidates c1r1/c1r3, PATCH /users/me/consents): the write
 * replaces profiles.consents wholesale. Prisma JSON fields are replaced by the
 * literal value on update, so keys written by other paths and the onboarding
 * acceptance timestamps are erased by an unrelated consent change.
 */
describe('PATCH /users/me/consents preserves existing consent keys (c1r1/c1r3)', () => {
  it('keeps photo_consent and terms_accepted_at when only email consent changes', async () => {
    const stored: { consents: Record<string, unknown> } = {
      consents: {
        photo_consent: true,
        terms_accepted_at: '2026-01-10T09:00:00.000Z',
      },
    };
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }),
        update: jest.fn(async (args: { data: { consents: Record<string, unknown> } }) => {
          // Prisma JSON semantics: the supplied value replaces the column.
          stored.consents = args.data.consents;
          return { id: 'user-1', consents: stored.consents };
        }),
      },
    } as unknown as PrismaService;

    const service = new UsersProfileService(prisma);
    await service.updateProfileConsents('user-1', { email: true });

    expect(stored.consents).toMatchObject({
      photo_consent: true,
      terms_accepted_at: '2026-01-10T09:00:00.000Z',
      email: true,
    });
  });
});
