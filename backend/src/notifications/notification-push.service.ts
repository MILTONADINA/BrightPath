import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { DevicePlatform } from './dto/device-token.dto';
import * as admin from 'firebase-admin';
import { minimumWakeData } from '../common/custody/push-wake-hint.helper';
import { NotificationPushAdmission } from './notification-push-admission.helper';
import {
  channelPracticeOn,
  PRACTICE_ONLY_NOT_SENT,
  PUSH_PRACTICE_SETTING,
} from '../communication/channel-practice.helper';

export interface Notification {
  id: string;
  tenantId: string;
  /** Trusted producer's leaf school; absent scope never admits a push. */
  organizationId?: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  // Content category (independent of severity) — drives per-category delivery
  // preferences (grade_notifications, fee_notifications, …).
  category?: 'grade' | 'fee' | 'announcement' | 'attendance';
  channels: ('push' | 'email' | 'sms')[];
  data?: Record<string, unknown>;
  /**
   * SEC-F2: the authenticated human who originated this send through an HTTP
   * route. Present ⇒ the send is route-originated: it is attributed to this
   * actor and never carries system_notification / permissionVerified SMS
   * governance. Absent ⇒ a server-internal system notification.
   */
  sender?: { actorId: string };
  read: boolean;
  createdAt: Date;
}

@Injectable()
export class NotificationPushService implements OnModuleInit {
  private readonly logger = new Logger(NotificationPushService.name);
  fcmEnabled = false;

  constructor(
    private readonly configService: ConfigService,
    private readonly deviceTokens: NotificationDeviceTokensService,
    @Optional()
    private readonly admission?: NotificationPushAdmission,
  ) {}

  onModuleInit() {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

    if (projectId && clientEmail && privateKey) {
      try {
        if (!admin.apps.length) {
          admin.initializeApp({
            credential: admin.credential.cert({
              projectId,
              clientEmail,
              privateKey: privateKey.replace(/\\n/g, '\n'),
            }),
          });
        }
        this.fcmEnabled = true;
        this.logger.log(
          'Firebase Admin SDK initialized — FCM transport configured',
        );
      } catch (error) {
        this.logger.warn(
          `Firebase initialization failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    } else {
      this.logger.log('FCM push disabled (no Firebase credentials)');
    }
  }

  // R17-07: only void is a provider success. Expected channel refusals are
  // non-fatal outcomes; delivery converts them to failed attempts before
  // reconcile(), never a false 'sent'/sent_at. Transport failures still reject.
  async sendPushNotification(
    notification: Notification,
  ): Promise<
    | void
    | 'PUSH_NOT_CONFIGURED'
    | 'PUSH_NOT_ADMITTED'
    | typeof PRACTICE_ONLY_NOT_SENT
  > {
    if (!this.fcmEnabled) {
      return channelPracticeOn(process.env, PUSH_PRACTICE_SETTING)
        ? PRACTICE_ONLY_NOT_SENT
        : 'PUSH_NOT_CONFIGURED';
    }
    // Same exact-channel, tenant/school decision source as SMS. Credentials
    // configure a transport; they never confer admission or sibling fallback.
    const admitted = await this.admission?.admit(
      notification,
      this.configService.get<string>('FIREBASE_PROJECT_ID') ?? '',
    );
    if (admitted !== true) {
      this.logger.warn('push.admission.denied');
      return 'PUSH_NOT_ADMITTED';
    }
    await this.sendFcmNotification(notification);
    this.logger.log(`Push notification sent to user ${notification.userId}`);
  }

  private async sendFcmNotification(notification: Notification): Promise<void> {
    const tokens = await this.deviceTokens.getDeviceTokens(notification.userId);
    if (tokens.length === 0) {
      this.logger.debug(`No FCM device tokens for user ${notification.userId}`);
      throw new Error(
        `No FCM device tokens registered for user ${notification.userId}`,
      );
    }
    // Feature 26 FR-027 (BP-PUSH-WAKE-001): a push is a minimum-content wake
    // hint. No title, body, tenant id or caller data leaves in the payload;
    // the app performs the authoritative catch-up and never renders a push as
    // truth. `category` keeps the existing Flutter router deep-link working.
    const message: admin.messaging.MulticastMessage = {
      tokens,
      data: minimumWakeData(notification.category, notification.id),
      android: {
        priority: 'high',
      },
      apns: { payload: { aps: { contentAvailable: true } } },
    };
    let response: admin.messaging.BatchResponse;
    try {
      response = await admin.messaging().sendEachForMulticast(message);
    } catch (error) {
      // A transport/provider error means nothing was delivered. Surface it so
      // reconcile() records this push attempt as a failure rather than 'sent'.
      this.logger.error(
        `FCM send failed for user ${notification.userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error instanceof Error ? error : new Error(String(error));
    }
    this.logger.log(
      `FCM: ${response.successCount} sent, ${response.failureCount} failed for user ${notification.userId}`,
    );
    if (response.failureCount > 0) {
      const invalidTokens: string[] = [];
      response.responses.forEach((resp, idx) => {
        if (
          resp.error &&
          (resp.error.code === 'messaging/invalid-registration-token' ||
            resp.error.code === 'messaging/registration-token-not-registered')
        ) {
          invalidTokens.push(tokens[idx]);
        }
      });
      if (invalidTokens.length > 0)
        await this.deviceTokens.removeDeviceTokens(
          notification.userId,
          invalidTokens,
        );
    }
    // Every targeted token failed → nothing was actually delivered. Treat this
    // push as a failed send so the delivery status is never falsely 'sent'.
    if (response.successCount === 0) {
      throw new Error(
        `FCM delivered to 0 of ${tokens.length} token(s) for user ${notification.userId}`,
      );
    }
  }

  // Device token management is delegated to NotificationDeviceTokensService.
  registerDeviceToken(userId: string, token: string, platform: DevicePlatform) {
    return this.deviceTokens.registerDeviceToken(userId, token, platform);
  }
  unregisterDeviceToken(userId: string, token: string) {
    return this.deviceTokens.unregisterDeviceToken(userId, token);
  }
}
