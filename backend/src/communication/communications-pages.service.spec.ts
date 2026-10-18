import { CommunicationsPagesService } from './communications-pages.service';

describe('CommunicationsPagesService', () => {
  const communications = { findMany: jest.fn(), count: jest.fn() };
  const profiles = { findMany: jest.fn() };
  const communication_recipients = { groupBy: jest.fn() };
  const service = new CommunicationsPagesService({
    communications,
    profiles,
    communication_recipients,
  } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    profiles.findMany.mockResolvedValue([]);
    communication_recipients.groupBy.mockResolvedValue([]);
  });

  it('returns page metadata after tenant/status/search filtering', async () => {
    const row = (id: string) => ({
      id,
      tenant_id: 'tenant-a',
      sender_id: null,
      type: 'email',
      subject: `Notice ${id}`,
      body: 'Body',
      status: 'draft',
      sent_at: null,
      created_at: new Date('2026-08-24T12:00:00Z'),
    });
    communications.findMany.mockResolvedValue([row('c1'), row('c2')]);
    communications.count.mockResolvedValue(51);

    const page = await service.findPage('tenant-a', {
      limit: 1,
      status: 'draft',
      search: 'Notice',
    });

    expect(page.data.map((item) => item.id)).toEqual(['c1']);
    expect(page.meta).toMatchObject({ total: 51, limit: 1, hasMore: true });
    expect(communications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-a',
          NOT: { status: 'deleted' },
          status: 'draft',
          OR: [
            { subject: { contains: 'Notice', mode: 'insensitive' } },
            { body: { contains: 'Notice', mode: 'insensitive' } },
            { type: { contains: 'Notice', mode: 'insensitive' } },
          ],
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 2,
      }),
    );
  });
});
