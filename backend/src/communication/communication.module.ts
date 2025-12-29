import { Module } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';
import { CommunicationService } from './communication.service';
import { CommunicationController } from './communication.controller';
import { NotificationService } from '../notifications/notification.service';
import { NotificationModule } from '../notifications/notification.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [NotificationModule, PrismaModule],
  providers: [
    AnnouncementsService,
    MessagesService,
    CommunicationService,
  ],
  controllers: [
    AnnouncementsController,
    MessagesController,
    CommunicationController,
  ],
  exports: [CommunicationService],
})
export class CommunicationModule {}
