/**
 * Feature 31 FR-001: the recipient statement returns one row per teacher and
 * school, so the probe's LIMIT must leave room for a teacher counted twice.
 */
import { PrismaService } from '../prisma/prisma.service';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import {
  listAuthorizedRelationshipConversationRecipientIds,
  listRelationshipConversationRecipients,
} from './conversation-recipient-directory.helper';

const row = (id: string, organization_id: string) => ({
  id,
  full_name: id,
  organization_id,
});

describe('FR-001 the recipient probe answers for every teacher asked about', () => {
  it('keeps a teacher behind one who teaches at two of the schools', async () => {
    const found = [
      row('teacher-a', 'school-a'),
      row('teacher-a', 'school-b'),
      row('teacher-b', 'school-a'),
    ];
    const prisma = staffedAt(
      {
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'parent', organization_id: null }]),
        },
        // The statement's LIMIT is its last value; the store would cut there.
        $queryRaw: jest.fn((query: { values: unknown[] }) =>
          Promise.resolve(found.slice(0, query.values.at(-1) as number)),
        ),
      },
      'school-a',
      'school-b',
    );

    await expect(
      listAuthorizedRelationshipConversationRecipientIds(
        prisma as unknown as PrismaService,
        'tenant-1',
        'parent-1',
        ['teacher-a', 'teacher-b'],
      ),
    ).resolves.toEqual(['teacher-a', 'teacher-b']);
  });

  it('keeps the untargeted directory read at 1,000 rows', async () => {
    const limits: unknown[] = [];
    const prisma = staffedAt(
      {
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'parent', organization_id: null }]),
        },
        $queryRaw: jest.fn((query: { values: unknown[] }) => {
          limits.push(query.values.at(-1));
          return Promise.resolve([]);
        }),
      },
      'school-a',
    );

    await listRelationshipConversationRecipients(
      prisma as unknown as PrismaService,
      'tenant-1',
      'parent-1',
    );

    expect(limits).toEqual([1000]);
  });
});
