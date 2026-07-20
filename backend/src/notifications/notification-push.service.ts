import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { DevicePlatform } from './dto/device-token.dto';
import * as admin from 'firebase-admin';

export interface Notification {
  id: string;
  tenantId: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  // Content category (independent of severity) — drives per-category delivery
  // preferences (grade_notifications, fee_notifications, …).
  category?: 'grade' | 'fee' | 'announcement' | 'attendance';
  channels: ('push' | 'email' | 'sms')[];
  data?: Record<string, unknown>;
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
        this.logger.log('Firebase Admin SDK initialized — FCM push enabled');
      } catch (error) {
        this.logger.warn(
          `Firebase initialization failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    } else {
      this.logger.log('FCM push disabled (no Firebase credentials)');
    }
  }

  // R17-07: the push channel must REJECT when delivery did not actually happen,
  // so NotificationDeliveryService.reconcile() records 'sent' only on a real
  // provider success (mirroring the email/SMS reject-on-failure invariant from
  // R7-18). Resolving unconditionally — as the previous implementation did when
  // FCM was disabled, had no device tokens, or the FCM send threw — recorded a
  // false 'sent'/sent_at for a push-only notification that was never delivered.
  async sendPushNotification(notification: Notification): Promise<void> {
    if (!this.fcmEnabled) {
      throw new Error('Push channel unavailable (FCM not configured)');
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
    const message: admin.messaging.MulticastMessage = {
      tokens,
      notification: { title: notification.title, body: notification.message },
      data: {
        notificationId: notification.id,
        // `type` is the SEVERITY (info/warning) — not routable. R66: also carry
        // the routable `category` (grade/fee/attendance) so the Flutter router
        // can deep-link fee-reminder / absence / grade-posted pushes (whose data
        // has no routable `type`) to the right screen.
        type: notification.type,
        category: notification.category ?? '',
        tenantId: notification.tenantId,
        ...(notification.data
          ? Object.fromEntries(
              Object.entries(notification.data).map(([k, v]) => [k, String(v)]),
            )
          : {}),
      },
      android: {
        priority: 'high',
        notification: { channelId: 'brightpath_notifications' },
      },
      apns: { payload: { aps: { sound: 'default', badge: 1 } } },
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
