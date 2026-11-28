import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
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
  it('refuses malformed external URLs instead of storing them as attachment links (FR-025)', async () => {
    await expect(
      durableMessageAttachments(
        {} as PrismaService,
        { attachmentUrl: 'not a URL' },
        'client-message-1',
        'tenant-1',
        'sender-1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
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
        'message-1',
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
