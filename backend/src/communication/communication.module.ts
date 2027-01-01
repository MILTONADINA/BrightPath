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
import { RecipientLinkListService } from './recipient-link-list.service';
import { RecipientLinkController } from './recipient-link.controller';
import { RecipientLinkCandidatesController } from './recipient-link-candidates.controller';
import { RecipientLinkCandidatesService } from './recipient-link-candidates.service';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { UserBlockService } from './user-block.service';
import { UserBlockController } from './user-block.controller';
import { MessageReportService } from './message-report.service';
import { MessageReportController } from './message-report.controller';
import { EvidenceHoldService } from './evidence-hold.service';
import { EvidenceHoldController } from './evidence-hold.controller';
import { EvidenceHoldExpiryController } from './evidence-hold-expiry.controller';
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
import {
  CommCapabilityRouteGuard,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';
import { CommunicationsPagesController } from './communications-pages.controller';
import { CommunicationsPagesService } from './communications-pages.service';
import { SmsModule } from './sms/sms.module';
import { VoiceContactModule } from './voice/voice-contact.module';
import { SmsSenderService } from './sms/sms-sender.service';
import { CommModerationService } from './moderation/comm-moderation.service';
import { CommModerationController } from './moderation/comm-moderation.controller';
import { CommModerationDecisionsController } from './moderation/comm-moderation-decisions.controller';
import { CommModerationCaseListService } from './moderation/comm-moderation-case-list.service';
import { CommModerationCasesController } from './moderation/comm-moderation-cases.controller';
import { CommModerationRemedyTargetsController } from './moderation/comm-moderation-remedy-targets.controller';
import { CommModerationRemedyTargetsService } from './moderation/comm-moderation-remedy-targets.service';
import { CommEmergencyService } from './emergency/comm-emergency.service';
import { CommEmergencyController } from './emergency/comm-emergency.controller';
import {
  COMM_EMERGENCY_ADMISSION,
  EmergencyWorkflowNotAdmitted,
} from './emergency/comm-emergency-admission';
import { CommPreferenceService } from './comm-preference.service';
import { CommPreferenceController } from './comm-preference.controller';
import { CommOutboxService } from './outbox/comm-outbox.service';
import { CommOutboxController } from './outbox/comm-outbox.controller';
import { CommOutboxDrainController } from './outbox/comm-outbox-drain.controller';
import {
  COMM_SMS_OUTBOX_ADAPTER,
  CommOutboxWorkerService,
} from './outbox/comm-outbox-worker.service';
import { COMM_CAPABILITY_GRANTS } from './outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from './outbox/comm-stored-grants';
import { CommDispatchStateService } from './outbox/comm-dispatch-state.service';
import { CommDispatchStateController } from './outbox/comm-dispatch-state.controller';
import { CommDispatchAcceptService } from './outbox/comm-dispatch-accept.service';
import { CommDispatchAcceptController } from './outbox/comm-dispatch-accept.controller';
import { CommDispatchCapabilityGuard } from './outbox/comm-dispatch-capability.guard';
import { CommProviderCallbackService } from './provider-callback/comm-provider-callback.service';
import { CommProviderCallbackController } from './provider-callback/comm-provider-callback.controller';
import {
  COMM_PROVIDER_STATUS_VERIFIERS,
  NoConfiguredProviderStatusVerifiers,
} from './provider-callback/comm-provider-status-verifier';
import { CommSignalsController } from './cross-cutting/comm-signals.controller';
import { CommunicationProviderAdmissionService } from './communication-provider-admission.service';
import { CommSafetyCapabilitiesController } from './safety-capabilities/comm-safety-capabilities.controller';
import { CommSafetyCapabilitiesService } from './safety-capabilities/comm-safety-capabilities.service';

@Module({
  imports: [
    NotificationModule,
    PrismaModule,
    EmailModule,
    PrincipalModule,
    SmsModule,
    // FR-020: disabled voice boundary (no profile, deny-all grants, disabled adapter).
    VoiceContactModule,
  ],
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
    RecipientLinkListService,
    RecipientLinkCandidatesService,
    // FR-024.e: the session's acting school (request-scoped).
    ActingSchoolCapabilities,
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
    CommCapabilityRouteGuard,
    CommOutboxService,
    CommOutboxWorkerService,
    CommPreferenceService,
    CommModerationService,
    CommModerationCaseListService,
    CommModerationRemedyTargetsService,
    // Feature 30 FR-073: the stored named school grants.
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    CommEmergencyService,
    // FR-003 / O-53-4: no release profile admits emergency communication.
    {
      provide: COMM_EMERGENCY_ADMISSION,
      useClass: EmergencyWorkflowNotAdmitted,
    },
    CommDispatchStateService,
    CommDispatchAcceptService,
    CommDispatchCapabilityGuard,
    CommProviderCallbackService,
    // OWNER-PROVIDER-001: no provider is enabled, so no callback can be verified.
    {
      provide: COMM_PROVIDER_STATUS_VERIFIERS,
      useClass: NoConfiguredProviderStatusVerifiers,
    },
    {
      provide: COMM_SMS_OUTBOX_ADAPTER,
      useFactory: (sender: SmsSenderService) => ({
        current: () => sender.outboundAdapter(),
        // No provider profile names an account yet; such rows stay indeterminate.
        accountRef: () => null,
      }),
      inject: [SmsSenderService],
    },
    // FR-015: provider-operation admission for every channel dispatcher.
    CommunicationProviderAdmissionService,
    // FR-027: reads the same grant and admission providers the operations use.
    CommSafetyCapabilitiesService,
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
    RecipientLinkCandidatesController,
    UserBlockController,
    MessageReportController,
    EvidenceHoldController,
    // FR-004: CronSecretGuard expiry sweep (vercel.json + cli/cron-jobs.ts).
    EvidenceHoldExpiryController,
    CommunicationLocaleController,
    CommunicationConfigController,
    CommunicationExtendedMessagesController,
    CommunicationDeliveryExtendedController,
    CommunicationsInboxController,
    CommunicationsPagesController,
    CommunicationsController,
    CommunicationTemplatesReadController,
    CommOutboxController,
    CommOutboxDrainController,
    CommPreferenceController,
    CommModerationCasesController,
    CommModerationController,
    CommModerationDecisionsController,
    CommModerationRemedyTargetsController,
    CommEmergencyController,
    CommDispatchStateController,
    CommDispatchAcceptController,
    CommProviderCallbackController,
    CommSignalsController,
    CommSafetyCapabilitiesController,
  ],
  exports: [
    CommunicationService,
    EmailModule,
    CommunicationProviderAdmissionService,
  ],
})
export class CommunicationModule {}
