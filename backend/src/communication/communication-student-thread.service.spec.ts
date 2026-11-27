import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CommunicationStudentThreadService } from './communication-student-thread.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CommunicationStudentThreadService', () => {
  let service: CommunicationStudentThreadService;
  let prisma: {
    students: { findFirst: jest.Mock };
    guardians: { findFirst: jest.Mock };
    messages: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      students: {
        findFirst: jest.fn().mockImplementation((args) => {
          // Guardian helper's STUDENT-self arm requires profile_id == userId; a
          // parent has no own-student row, so that arm resolves null.
          if (args?.where?.profile_id) return Promise.resolve(null);
          return Promise.resolve({ first_name: 'Ada', last_name: 'Lovelace' });
        }),
      },
      guardians: { findFirst: jest.fn().mockResolvedValue({ id: 'g-1' }) },
      user_roles: { findMany: jest.fn() },
      messages: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'root-1',
            body: 'Please call me',
            sent_at: new Date('2026-06-01T10:00:00Z'),
            sender_id: 'parent-1',
            users: { first_name: 'Pat', last_name: 'Parent' },
            message_recipients: [],
          },
          {
            id: 'reply-1',
            body: 'We will call this afternoon',
            sent_at: new Date('2026-06-01T11:00:00Z'),
            sender_id: 'admin-1',
            users: { first_name: 'Sam', last_name: 'Staff' },
            message_recipients: [{ read_at: new Date() }],
          },
        ]),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationStudentThreadService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationStudentThreadService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns the parent↔school thread mapped to the portal shape', async () => {
    const res = await service.studentThread('t-1', 'parent-1', 's-1', [
      'parent',
    ]);

    // Roots and replies are selected as one final relation-scoped set.
    const threadWhere = prisma.messages.findMany.mock.calls[0][0].where;
    expect(threadWhere).toMatchObject({
      tenant_id: 't-1',
    });
    expect(threadWhere.OR).toEqual([
      {
        subject: 'Parent message re: Ada Lovelace',
        OR: [
          { sender_id: 'parent-1' },
          {
            message_recipients: {
              some: {
                recipient_id: 'parent-1',
                tenant_id: 't-1',
                deleted_at: null,
                users: { tenant_id: 't-1' },
              },
            },
          },
        ],
      },
      {
        messages: {
          is: {
            tenant_id: 't-1',
            subject: 'Parent message re: Ada Lovelace',
            OR: [
              { sender_id: 'parent-1' },
              {
                message_recipients: {
                  some: {
                    recipient_id: 'parent-1',
                    tenant_id: 't-1',
                    deleted_at: null,
                    users: { tenant_id: 't-1' },
                  },
                },
              },
            ],
          },
        },
      },
    ]);

    expect(res).toEqual([
      {
        id: 'root-1',
        type: 'email',
        content: 'Please call me',
        timestamp: '2026-06-01T10:00:00.000Z',
        status: 'sent',
        sender: 'Pat Parent',
      },
      {
        id: 'reply-1',
        type: 'email',
        content: 'We will call this afternoon',
        timestamp: '2026-06-01T11:00:00.000Z',
        status: 'read',
        sender: 'Sam Staff',
      },
    ]);
  });

  it('returns an empty list when there are no thread messages', async () => {
    prisma.messages.findMany.mockReset();
    prisma.messages.findMany.mockResolvedValueOnce([]);

    const res = await service.studentThread('t-1', 'parent-1', 's-1', [
      'parent',
    ]);

    expect(res).toEqual([]);
    expect(prisma.messages.findMany).toHaveBeenCalledTimes(1);
  });

  it('limits staff readers to the schools granted by their role row', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    prisma.students.findFirst.mockImplementation((args) => {
      if (args?.where?.organization_id) return Promise.resolve(null);
      return Promise.resolve({ first_name: 'Ada', last_name: 'Lovelace' });
    });

    await expect(
      service.studentThread('t-1', 'teacher-1', 's-in-school-b', ['teacher']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 's-in-school-b',
        tenant_id: 't-1',
        deleted_at: null,
        organization_id: { in: ['school-a'] },
      },
      select: { first_name: true, last_name: true },
    });
    expect(prisma.messages.findMany).not.toHaveBeenCalled();
  });

  it('404s a student outside the caller tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.studentThread('t-1', 'parent-1', 's-x', ['parent']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.messages.findMany).not.toHaveBeenCalled();
  });

  it('403s a parent not linked to the child (IDOR guard)', async () => {
    prisma.guardians.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.studentThread('t-1', 'parent-1', 's-1', ['parent']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.messages.findMany).not.toHaveBeenCalled();
  });

  it('marks an unread recipient message as delivered', async () => {
    prisma.messages.findMany.mockReset();
    prisma.messages.findMany.mockResolvedValueOnce([
      {
        id: 'root-1',
        body: 'Notice',
        sent_at: new Date('2026-06-02T09:00:00Z'),
        sender_id: 'admin-1',
        users: { first_name: 'Sam', last_name: 'Staff' },
        message_recipients: [{ read_at: null }],
      },
    ]);

    const res = await service.studentThread('t-1', 'parent-1', 's-1', [
      'parent',
    ]);
    expect(res[0].status).toBe('delivered');
  });

  it('INV-TRUTH-004 exhausts final thread pages instead of capping roots first', async () => {
    const row = (index: number) => ({
      id: `message-${index}`,
      body: `Message ${index}`,
      sent_at: new Date(1_800_000_000_000 + index),
      sender_id: 'parent-1',
      users: { first_name: 'Pat', last_name: 'Parent' },
      message_recipients: [],
    });
    prisma.messages.findMany.mockReset();
    prisma.messages.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 200 }, (_, index) => row(index)),
      )
      .mockResolvedValueOnce([row(200)]);

    const result = await service.studentThread('t-1', 'parent-1', 's-1', [
      'parent',
    ]);

    expect(result).toHaveLength(201);
    expect(result.at(-1)?.id).toBe('message-200');
    expect(prisma.messages.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'message-199' }, skip: 1 }),
    );
  });
});
