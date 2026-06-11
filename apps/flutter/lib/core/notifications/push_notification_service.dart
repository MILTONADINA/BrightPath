import 'dart:convert';
import 'dart:io' show Platform;
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import '../api/api_client.dart';

/// Push notification service — FCM for remote, local for offline sync alerts
/// Per NATIVE_APP_ARCHITECTURE.md Section 8
class PushNotificationService {
  static final _localNotifications = FlutterLocalNotificationsPlugin();
  static const _channelId = 'brightpath_default';
  static const _channelName = 'BrightPath Notifications';

  /// Resolves the current platform string for the device-token registration
  /// payload.  Falls back to 'desktop' for macOS/Windows/Linux.
  static String get _platform {
    if (kIsWeb) return 'web';
    if (Platform.isAndroid) return 'android';
    if (Platform.isIOS) return 'ios';
    return 'desktop';
  }

  /// Initialize Firebase + notification channels.
  ///
  /// If the Firebase config files (google-services.json / GoogleService-Info.plist)
  /// are absent the init will throw.  We catch that and log a warning so the rest
  /// of the app keeps running — push is optional.
  static Future<void> initialize() async {
    try {
      await Firebase.initializeApp();
    } catch (e) {
      debugPrint(
        '[PushNotificationService] Firebase init failed — push notifications '
        'disabled. Ensure google-services.json / GoogleService-Info.plist is '
        'present in release builds. Error: $e',
      );
      return;
    }

    // Request permission (iOS requires explicit ask)
    await FirebaseMessaging.instance.requestPermission();

    // Configure local notifications
    await _localNotifications.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
        iOS: DarwinInitializationSettings(),
      ),
      onDidReceiveNotificationResponse: _onNotificationTapped,
    );

    // Handle foreground messages
    FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

    // Handle background messages
    FirebaseMessaging.onBackgroundMessage(_handleBackgroundMessage);

    // Handle notification taps when app was terminated
    FirebaseMessaging.onMessageOpenedApp.listen(_handleNotificationOpen);
  }

  /// Register device token with backend.
  ///
  /// [api] must be the DI-provided [ApiClient] so that certificate pinning and
  /// auth interceptors are in effect.
  static Future<void> registerToken(ApiClient api) async {
    // Guard: Firebase may not have initialised (missing config files).
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) {
        // Backend route is @Post('device-token') (NotificationBroadcastController);
        // body {token, platform} matches RegisterDeviceTokenDto.
        await api.post<void>('/notifications/device-token', data: {
          'token': token,
          'platform': _platform,
        },);
      }
    } catch (e) {
      // Push is optional — the app works without it — but log so a
      // registration failure is observable rather than fully silent.
      debugPrint('[PushNotificationService] device-token registration failed: $e');
    }

    // Listen for token refresh
    FirebaseMessaging.instance.onTokenRefresh.listen((token) async {
      try {
        await api.post<void>('/notifications/device-token', data: {
          'token': token,
          'platform': _platform,
        },);
      } catch (e) {
        debugPrint(
          '[PushNotificationService] device-token refresh registration failed: $e',
        );
      }
    });
  }

  /// Show a local notification (for offline sync alerts, etc.)
  static Future<void> showLocalNotification({
    required String title,
    required String body,
    Map<String, dynamic>? data,
  }) async {
    await _localNotifications.show(
      id: DateTime.now().millisecondsSinceEpoch ~/ 1000,
      title: title,
      body: body,
      notificationDetails: const NotificationDetails(
        android: AndroidNotificationDetails(
          _channelId,
          _channelName,
          importance: Importance.high,
          priority: Priority.high,
        ),
        iOS: DarwinNotificationDetails(),
      ),
      payload: data != null ? jsonEncode(data) : null,
    );
  }

  static void _handleForegroundMessage(RemoteMessage message) {
    // Show local notification when app is in foreground
    showLocalNotification(
      title: message.notification?.title ?? 'BrightPath',
      body: message.notification?.body ?? '',
      data: message.data,
    );
  }

  static void _handleNotificationOpen(RemoteMessage message) {
  }

  static void _onNotificationTapped(NotificationResponse response) {
  }
}

/// Background message handler — must be top-level function
@pragma('vm:entry-point')
Future<void> _handleBackgroundMessage(RemoteMessage message) async {
  // Background messages are handled by the system tray notification
  // No additional processing needed unless we want to trigger sync
}
