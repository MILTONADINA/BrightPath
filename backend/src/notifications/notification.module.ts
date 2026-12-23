import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationPushService } from './notification-push.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationRecordsService } from './notification-records.service';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { NotificationController } from './notification.controller';
import { NotificationBroadcastController } from './notification-broadcast.controller';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { NotificationsSentController } from './notifications-sent.controller';
import { NotificationsSentService } from './notifications-sent.service';
import { NotificationTemplatesController } from './notification-templates.controller';
import { NotificationTemplatesService } from './notification-templates.service';
import { NotificationsSystemController } from './notifications-system.controller';
import { NotificationsSystemService } from './notifications-system.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { NotificationTestEntitlementGuard } from './notification-test-entitlement.guard';
import { ConsentsModule } from '../consents/consents.module';
import { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';
import { CommunicationProviderAdmissionService } from '../communication/communication-provider-admission.service';
import { NotificationPushAdmission } from './notification-push-admission.helper';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import { COMM_CAPABILITY_GRANTS } from '../communication/outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../communication/outbox/comm-stored-grants';

@Module({
  // ConsentsModule exports ConsentQueuedRecheckService for the Feature 83
  // FR-008/FR-017 per-recipient stop gate (no cycle: it imports neither).
  imports: [PrismaModule, EntitlementsModule, ConsentsModule],
  providers: [
    DependentProcessingGate,
    NotificationService,
    NotificationPushService,
    CommunicationProviderAdmissionService,
    NotificationPushAdmission,
    ProviderDecisionsService,
    NotificationDeliveryService,
    NotificationPreferencesService,
    NotificationRecordsService,
    NotificationTriggersService,
    NotificationDeviceTokensService,
    NotificationsSentService,
    NotificationTemplatesService,
    NotificationsSystemService,
    NotificationTestEntitlementGuard,
    // SEC-F2 / FR-024: POST /notifications and /notifications/bulk ask the
    // communication capability source (feature 30 FR-073: named school grants).
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
  ],
  controllers: [
    // NotificationBroadcastController owns the literal DELETE/POST
    // 'device-token' routes and MUST register before NotificationController,
    // whose @Delete(':id') (ParseUUIDPipe) would otherwise capture
    // 'device-token' and reject it 400 (Express matches first-registered).
    // Mirrors the classes.module.ts literal-before-:id ordering.
    NotificationBroadcastController,
    // 'system' + 'system/:id/read' are literal-prefixed and must register
    // before NotificationController's dynamic ':id/read' route.
    NotificationsSystemController,
    NotificationController,
    NotificationPreferencesController,
    NotificationsSentController,
    NotificationTemplatesController,
  ],
  exports: [NotificationService],
})
export class NotificationModule {}
