import { Module } from '@nestjs/common';
import { RealTimeMessagesController } from './messages.controller';
import { MessagesConversationsController } from './messages-conversations.controller';
import { ConversationsParentTeacherController } from './conversations-parent-teacher.controller';
import { ConversationsCrudController } from './conversations-crud.controller';
import { ConversationMessageVersionsController } from './conversation-message-versions.controller';
import { ConversationParticipantsController } from './conversation-participants.controller';
import { MessagesInboxQueryController } from './messages-inbox-query.controller';
import { MessageVersionsController } from './message-versions/message-versions.controller';
import { MessageVersionsService } from './message-versions/message-versions.service';
import { MessagesService } from './messages.service';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { ConversationsCrudService } from './conversations-crud.service';
import { ConversationMessageVersionsService } from './conversation-message-versions.service';
import { ConversationGroupCreationService } from './conversation-group-creation.service';
import { ConversationParticipantsService } from './conversation-participants.service';
import { MessagesSendService } from './messages-send.service';
import { MessagesReadService } from './messages-read.service';
import { MessagesMarkReadService } from './messages-mark-read.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';
import { FilesModule } from '../files/files.module';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { COMM_CAPABILITY_GRANTS } from '../communication/outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../communication/outbox/comm-stored-grants';
import {
  CONVERSATION_GROUP_MANAGE_GRANTS,
  StoredConversationGroupManageGrants,
} from './conversation-group-manage-grants';

@Module({
  imports: [PrismaModule, NotificationModule, FilesModule],
  controllers: [
    RealTimeMessagesController,
    MessagesConversationsController,
    ConversationsParentTeacherController,
    ConversationsCrudController,
    ConversationMessageVersionsController,
    ConversationParticipantsController,
    MessagesInboxQueryController,
    // Last: its ':messageId/versions' must not shadow 'conversations/:id'.
    MessageVersionsController,
  ],
  providers: [
    MessagesService,
    MessagesInboxQueryService,
    MessagesConversationsService,
    ConversationsParentTeacherService,
    ConversationsCrudService,
    ConversationMessageVersionsService,
    ConversationParticipantsService,
    ConversationGroupCreationService,
    MessagesSendService,
    MessagesReadService,
    MessagesMarkReadService,
    CommunicationSettingsService,
    ConversationSendPolicyService,
    // FR-024 / feature 30 FR-073: the same stored named school grants the
    // communication module binds.
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    // FR-029 rule 1: group management is a stored named school grant.
    {
      provide: CONVERSATION_GROUP_MANAGE_GRANTS,
      useClass: StoredConversationGroupManageGrants,
    },
    MessageVersionsService,
  ],
  exports: [MessagesService],
})
export class RealTimeMessagesModule {}
