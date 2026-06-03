import { Module } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { MessagesService } from './messages.service';
import { MessagesThreadService } from './messages-thread.service';
import { MessagesController } from './messages.controller';
import { CommunicationService } from './communication.service';
import { CommunicationController } from './communication.controller';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
// NotificationService import removed - provided via NotificationModule
import { NotificationModule } from '../notifications/notification.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from './email/email.module';

@Module({
  imports: [NotificationModule, PrismaModule, EmailModule],
  providers: [
    AnnouncementsService,
    MessagesService,
    MessagesThreadService,
    CommunicationService,
  ],
  controllers: [
    AnnouncementsController,
    MessagesController,
    CommunicationController,
    CommunicationMessagesReadController,
    CommunicationBroadcastsController,
    CommunicationAnnouncementsController,
  ],
  exports: [CommunicationService, EmailModule],
})
export class CommunicationModule {}
