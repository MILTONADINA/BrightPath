import { PrismaService } from '../../prisma/prisma.service';
import { RedirectAllowlistService } from './redirect-allowlist.service';

describe('FR-008 RedirectAllowlistService', () => {
  const findMany = jest.fn();
  const service = new RedirectAllowlistService({
    redirect_allowlist: { findMany },
  } as unknown as PrismaService);
  const NOW = new Date('2026-11-10T00:00:00Z');
  beforeEach(() => findMany.mockReset());

  it('reads only currently valid rows for the surface, bounded, and drops malformed rows', async () => {
    findMany.mockResolvedValue([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        path_prefix: '/reset-password',
      },
      { surface: 'portal', origin: 'https://*.example.org', path_prefix: '/' },
    ]);
    await expect(service.entriesFor('portal', NOW)).resolves.toEqual([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        pathPrefix: '/reset-password',
      },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          surface: 'portal',
          valid_from: { lte: NOW },
          OR: [{ valid_to: null }, { valid_to: { gt: NOW } }],
        },
        take: 100,
      }),
    );
  });

  it('returns the admitted URL and refuses an off-allowlist target with REDIRECT_NOT_ALLOWED', async () => {
    findMany.mockResolvedValue([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        path_prefix: '/reset-password',
      },
    ]);
    await expect(
      service.assertRedirectAllowed(
        'https://portal.example.org/reset-password',
        'portal',
        NOW,
      ),
    ).resolves.toBe('https://portal.example.org/reset-password');
    await expect(
      service.assertRedirectAllowed(
        'https://portal.example.org@evil.example/reset-password',
        'portal',
        NOW,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.REDIRECT.NOT_ALLOWED' });
  });

  it('fails closed when no allowlist row exists', async () => {
    findMany.mockResolvedValue([]);
    await expect(
      service.assertRedirectAllowed(
        'https://portal.example.org/',
        'portal',
        NOW,
      ),
    ).rejects.toMatchObject({
      code: 'SECURITY.REDIRECT.NOT_ALLOWED',
    });
  });
});
