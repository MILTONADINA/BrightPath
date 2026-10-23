import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveSessionReadWhere } from './activities-sessions-visibility.helper';

describe('resolveSessionReadWhere', () => {
  const db = (roles: Array<{ role: string; organization_id: string | null }>) =>
    ({
      user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    }) as unknown as PrismaService;

  it('is unrestricted for a tenant-wide operator', async () => {
    await expect(
      resolveSessionReadWhere(
        db([{ role: 'admin', organization_id: null }]),
        't1',
        'u1',
      ),
    ).resolves.toEqual({});
  });

  it('is limited to the operator rows schools, ignoring a non-operator row', async () => {
    const where = await resolveSessionReadWhere(
      db([
        { role: 'teacher', organization_id: 'org-A' },
        { role: 'student', organization_id: 'org-B' },
      ]),
      't1',
      'u1',
    );
    expect(where).toEqual({
      extra_curricular_activities: { organization_id: { in: ['org-A'] } },
    });
  });

  it('refuses a caller whose rows are all non-operator (a student)', async () => {
    await expect(
      resolveSessionReadWhere(
        db([{ role: 'student', organization_id: 'org-A' }]),
        't1',
        'u1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
