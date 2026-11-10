import { Module } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';
import { MessagesService } from './messages.service';
import { MessagesThreadService } from './messages-thread.service';
import { MessagesStatsService } from './messages-stats.service';
import { MessagesController } from './messages.controller';
import { CommunicationService } from './communication.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { CommunicationController } from './communication.controller';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { CommunicationBroadcastsController } from './communication-broadcasts.controller';
import { CommunicationAnnouncementsController } from './communication-announcements.controller';
import { CommunicationSettingsController } from './communication-settings.controller';
import { CommunicationSettingsService } from './communication-settings.service';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import { CommunicationApprovalsController } from './communication-approvals.controller';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { CommunicationPreviewCheckController } from './communication-preview-check.controller';
import { CommunicationPreviewCheckService } from './communication-preview-check.service';
import { RecipientLinkService } from './recipient-link.service';
import { RecipientLinkController } from './recipient-link.controller';
import { UserBlockService } from './user-block.service';
import { UserBlockController } from './user-block.controller';
import { MessageReportService } from './message-report.service';
import { MessageReportController } from './message-report.controller';
import { EvidenceHoldService } from './evidence-hold.service';
import { EvidenceHoldController } from './evidence-hold.controller';
import { CommunicationLocaleController } from './communication-locale.controller';
import { CommunicationLocaleService } from './communication-locale.service';
import { CommunicationConfigController } from './communication-config.controller';
import { CommunicationExtendedMessagesController } from './communication-extended-messages.controller';
import { CommunicationExtendedMessagesService } from './communication-extended-messages.service';
import { CommunicationPolicyService } from './communication-policy.service';
import { CommunicationStudentThreadService } from './communication-student-thread.service';
import { CommunicationDeliveryExtendedController } from './communication-delivery-extended.controller';
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { CommunicationTemplatesService } from './communication-templates.service';
import { CommunicationTemplatesReadService } from './communication-templates-read.service';
import { CommunicationTemplatesReadController } from './communication-templates-read.controller';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { CommunicationsController } from './communications.controller';
import { CommunicationsInboxController } from './communications-inbox.controller';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import { CommunicationsInboxService } from './communications-inbox.service';
// NotificationService import removed - provided via NotificationModule
import { NotificationModule } from '../notifications/notification.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailModule } from './email/email.module';
import { PrincipalModule } from '../principal/principal.module';
import { CommSendPermissionGuard } from './comm-send-permission.guard';
import { CommunicationsPagesController } from './communications-pages.controller';
import { CommunicationsPagesService } from './communications-pages.service';

@Module({
  imports: [NotificationModule, PrismaModule, EmailModule, PrincipalModule],
  providers: [
    AnnouncementsService,
    MessagesService,
    MessagesThreadService,
    MessagesStatsService,
    CommunicationService,
    CommunicationBroadcastDispatchService,
    CommunicationSettingsService,
    CommunicationRolePermissionsService,
    CommunicationApprovalsService,
    CommunicationPreviewCheckService,
    RecipientLinkService,
    UserBlockService,
    MessageReportService,
    EvidenceHoldService,
    CommunicationLocaleService,
    CommunicationTemplatesService,
    CommunicationTemplatesReadService,
    CommunicationDeliveryService,
    CommunicationExtendedMessagesService,
    CommunicationPolicyService,
    CommunicationStudentThreadService,
    CommunicationDeliveryExtendedService,
    CommunicationsComposeService,
    CommunicationsPagesService,
    CommunicationsRecipientsService,
    CommunicationsInboxService,
    CommSendPermissionGuard,
  ],
  controllers: [
    MessagesController,
    CommunicationController,
    CommunicationMessagesReadController,
    CommunicationBroadcastsController,
    CommunicationAnnouncementsController,
    CommunicationSettingsController,
    CommunicationApprovalsController,
    CommunicationPreviewCheckController,
    RecipientLinkController,
    UserBlockController,
    MessageReportController,
    EvidenceHoldController,
    CommunicationLocaleController,
    CommunicationConfigController,
    CommunicationExtendedMessagesController,
    CommunicationDeliveryExtendedController,
    CommunicationsInboxController,
    CommunicationsPagesController,
    CommunicationsController,
    CommunicationTemplatesReadController,
  ],
  exports: [CommunicationService, EmailModule],
})
export class CommunicationModule {}
