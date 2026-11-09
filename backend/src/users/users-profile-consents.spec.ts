import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';

/**
 * Regression (candidates c1r1/c1r3, INV-DATA-006): PATCH /users/me/consents
 * replaces profiles.consents wholesale. Prisma JSON fields are replaced by the
 * literal value on update, so keys written by other paths and the onboarding
 * acceptance timestamps are erased by an unrelated consent change.
 */
describe('PATCH /users/me/consents preserves existing consent keys (c1r1/c1r3, INV-DATA-006)', () => {
  it('keeps photo_consent and terms_accepted_at when only email consent changes', async () => {
    const stored: { consents: Record<string, unknown> } = {
      consents: {
        photo_consent: true,
        terms_accepted_at: '2026-01-10T09:00:00.000Z',
      },
    };
    const prisma = {
      profiles: {
        // The stored row, as the database returns it for the requested select.
        findUnique: jest.fn(async () => ({
          id: 'user-1',
          consents: stored.consents,
        })),
        update: jest.fn(
          async (args: { data: { consents: Record<string, unknown> } }) => {
            // Prisma JSON semantics: the supplied value replaces the column.
            stored.consents = args.data.consents;
            return { id: 'user-1', consents: stored.consents };
          },
        ),
      },
      // The atomic merge statement (users-consent-merge.helper.ts): the patch
      // is jsonb-concatenated onto the stored object; acceptance keys are kept.
      $executeRaw: jest.fn(async (sql: { values: unknown[] }) => {
        const [patchJson] = sql.values as [string];
        const base = stored.consents;
        const kept = Object.fromEntries(
          Object.entries(base).filter(([k]) =>
            [
              'terms_accepted_at',
              'privacy_accepted_at',
              'data_processing_accepted_at',
            ].includes(k),
          ),
        );
        stored.consents = {
          ...base,
          ...(JSON.parse(patchJson) as Record<string, unknown>),
          ...kept,
        };
        return 1;
      }),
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
