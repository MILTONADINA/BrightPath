import { Module } from '@nestjs/common';
import { RealTimeMessagesController } from './messages.controller';
import { MessagesConversationsController } from './messages-conversations.controller';
import { ConversationsParentTeacherController } from './conversations-parent-teacher.controller';
import { MessagesService } from './messages.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { MessagesSendService } from './messages-send.service';
import { MessagesReadService } from './messages-read.service';
import { MessagesMarkReadService } from './messages-mark-read.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [
    RealTimeMessagesController,
    MessagesConversationsController,
    ConversationsParentTeacherController,
  ],
  providers: [
    MessagesService,
    MessagesConversationsService,
    ConversationsParentTeacherService,
    MessagesSendService,
    MessagesReadService,
    MessagesMarkReadService,
  ],
  exports: [MessagesService],
})
export class RealTimeMessagesModule {}
