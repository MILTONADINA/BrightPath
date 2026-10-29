import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { PendingMigrationException } from '../common/pending-schema.helper';
import {
  classifyConversationRelationshipTargets,
  assertConversationTenantPolicy,
  claimConversationDailySlot,
} from './conversation-send-policy.helper';
import { existingDirectConv } from './conversation-dedup.helper';
import { ConversationListQueryDto } from './dto/conversation-list-query.dto';
import {
  durableMessageAttachments,
  freshMessageAttachmentUrl,
} from './messages-attachment.helper';
import { filterParticipantsToTenant } from './participant-tenant-filter';
import { double } from '../../test/support/test-double';

describe('message relationship-policy edge contracts', () => {
  it('does not deduplicate a group-sized participant set', async () => {
    const prisma = {
      conversations: { findFirst: jest.fn() },
      conversation_participants: { updateMany: jest.fn() },
    };
    await expect(
      existingDirectConv(
        prisma as never,
        ['user-1', 'user-2', 'user-3'],
        'tenant-1',
      ),
    ).resolves.toBeNull();
    expect(prisma.conversations.findFirst).not.toHaveBeenCalled();
  });

  it('classifies parent/principal and educator/parent pairs without binding independent staff', () => {
    expect(
      classifyConversationRelationshipTargets(
        [{ role: 'parent', organization_id: 'school-1' }],
        [
          { user_id: 'principal-1', role: 'principal' },
          { user_id: 'teacher-1', role: 'teacher' },
          { user_id: 'owner-1', role: 'owner' },
        ],
      ),
    ).toEqual({
      senderRoles: ['parent'],
      parentToEducator: ['teacher-1'],
      educatorToParent: [],
      parentToPrincipal: ['principal-1'],
    });
    expect(
      classifyConversationRelationshipTargets(
        [{ role: 'teacher', organization_id: 'school-1' }],
        [{ user_id: 'parent-1', role: 'parent' }],
      ).educatorToParent,
    ).toEqual(['parent-1']);
  });

  it('enforces the two distinct tenant switches not covered by teacher policy', () => {
    expect(() =>
      assertConversationTenantPolicy(
        {
          parents_can_message_teachers: true,
          parents_can_message_principal: false,
          teachers_can_message_parents: true,
        },
        {
          senderRoles: ['parent'],
          parentToEducator: [],
          educatorToParent: [],
          parentToPrincipal: ['principal-1'],
        },
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertConversationTenantPolicy(
        {
          parents_can_message_teachers: true,
          parents_can_message_principal: true,
          teachers_can_message_parents: false,
        },
        {
          senderRoles: ['teacher'],
          parentToEducator: [],
          educatorToParent: ['parent-1'],
          parentToPrincipal: [],
        },
      ),
    ).toThrow('Teacher-to-parent messaging is disabled by policy');
  });

  it('turns an atomic rate-limit storage failure into an explicit outage', async () => {
    await expect(
      claimConversationDailySlot(
        {
          $queryRaw: jest.fn().mockRejectedValue(new Error('database offline')),
        } as unknown as PrismaService,
        'tenant-1',
        'sender-1',
        25,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('message attachment and query edges', () => {
  it('refuses a URL that is not a signed BrightPath file URL instead of storing it as evidence (INV-AUTHZ-030)', async () => {
    const prisma = { file_records: { findFirst: jest.fn() } };
    for (const attachmentUrl of [
      'not a URL',
      'https://evil.example/storage/v1/object/public/uploads/tenant-2/x.jpg',
      'https://project.supabase.co/storage/v1/object/sign/other-bucket/x.jpg',
    ]) {
      await expect(
        durableMessageAttachments(
          double<PrismaService>(prisma),
          { attachmentUrl },
          'client-message-1',
          'tenant-1',
          'sender-1',
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    }
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
  });

  it('resolves attachmentFileId against the sender-owned confirmed chat file only', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        id: 'file-1',
        path: 'tenant-1/chat_attachment/2026/a.jpg',
      })
      .mockResolvedValueOnce(null);
    const prisma = double<PrismaService>({ file_records: { findFirst } });
    await expect(
      durableMessageAttachments(
        prisma,
        { attachmentFileId: 'file-1' },
        'client-message-1',
        'tenant-1',
        'sender-1',
      ),
    ).resolves.toEqual({
      clientMessageId: 'client-message-1',
      fileId: 'file-1',
      path: 'tenant-1/chat_attachment/2026/a.jpg',
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'file-1',
        tenant_id: 'tenant-1',
        uploaded_by: 'sender-1',
        category: 'chat_attachment',
        ingest_state: 'usable',
        deleted_at: null,
      },
      select: { id: true, path: true },
    });
    await expect(
      durableMessageAttachments(
        prisma,
        { attachmentFileId: 'file-2' },
        'client-message-1',
        'tenant-1',
        'sender-1',
      ),
    ).rejects.toMatchObject({ code: 'FILE.NOT_FOUND' });
  });

  it('refuses to attach a file that is not USABLE — quarantined bytes are never evidence (INV-STORAGE-004)', async () => {
    const findFirst = jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        where.ingest_state === 'usable' ? null : { id: 'file-q', path: 'p' },
    );
    await expect(
      durableMessageAttachments(
        double<PrismaService>({ file_records: { findFirst } }),
        { attachmentFileId: 'file-q' },
        'client-message-1',
        'tenant-1',
        'sender-1',
      ),
    ).rejects.toMatchObject({ code: 'FILE.NOT_FOUND' });
    expect(findFirst.mock.calls[0][0].where.ingest_state).toBe('usable');
  });

  it('fails closed with a 503 naming the lifecycle migration when its columns are absent', async () => {
    const p2022 = Object.assign(new Error('column does not exist'), {
      code: 'P2022',
    });
    const prisma = double<PrismaService>({
      file_records: { findFirst: jest.fn().mockRejectedValue(p2022) },
    });
    await expect(
      durableMessageAttachments(
        prisma,
        { attachmentFileId: 'file-1' },
        'c',
        't',
        's',
      ),
    ).rejects.toBeInstanceOf(PendingMigrationException);
    await expect(
      freshMessageAttachmentUrl(
        prisma,
        { getSignedDownloadUrl: jest.fn() } as never,
        { fileId: 'file-1' },
        't',
      ),
    ).rejects.toBeInstanceOf(PendingMigrationException);
  });

  it('returns only the client id when no attachment reference is supplied', async () => {
    await expect(
      durableMessageAttachments(
        {} as PrismaService,
        {},
        'client-message-1',
        'tenant-1',
        'sender-1',
      ),
    ).resolves.toEqual({ clientMessageId: 'client-message-1' });
  });

  it('still echoes a legacy stored external link on read without re-resolving it', async () => {
    const storage = { getSignedDownloadUrl: jest.fn() };
    await expect(
      freshMessageAttachmentUrl(
        {} as PrismaService,
        storage as never,
        { url: 'https://legacy.example/link.pdf' },
        'tenant-1',
      ),
    ).resolves.toBe('https://legacy.example/link.pdf');
    expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
  });

  it('returns no signed URL when the durable file record disappeared', async () => {
    const storage = { getSignedDownloadUrl: jest.fn() };
    await expect(
      freshMessageAttachmentUrl(
        {
          file_records: { findFirst: jest.fn().mockResolvedValue(null) },
        } as unknown as PrismaService,
        storage as never,
        { fileId: 'file-1' },
        'tenant-1',
      ),
    ).resolves.toBeNull();
    expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
  });

  it('short-circuits an empty participant list without an unbounded query', async () => {
    const findMany = jest.fn();
    await expect(
      filterParticipantsToTenant(
        { profiles: { findMany } } as unknown as PrismaService,
        [],
        'tenant-1',
      ),
    ).resolves.toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('coerces the bounded conversation page size from an HTTP query string', () => {
    expect(
      plainToInstance(ConversationListQueryDto, { limit: '25' }).limit,
    ).toBe(25);
  });
});
