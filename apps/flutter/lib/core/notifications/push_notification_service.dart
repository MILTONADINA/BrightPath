import 'dart:convert';
import 'dart:io' show Platform;
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import '../api/api_client.dart';
import 'device_token_registration.dart';
import 'notification_router.dart';
import 'push_background_handler.dart';
import 'push_event_feed_wake.dart';
import 'push_provider_admission.dart';

/// FCM delivery, local notifications, and non-authoritative feed wake-ups.
class PushNotificationService {
  static final _localNotifications = FlutterLocalNotificationsPlugin();
  static const _channelId = 'brightpath_default';
  static const _channelName = 'BrightPath Notifications';

  /// Navigation sink wired by the app at startup; null taps are harmless.
  static void Function(String route)? _navigate;

  /// Wires the in-app navigator and its authentication gate.
  static void configureNavigation(
    void Function(String route) navigate, {
    bool Function()? isAuthenticated,
  }) {
    _navigate = navigate;
    _isAuthenticated = isAuthenticated;
    _dispatchInitialMessage();
  }

  static bool Function()? _isAuthenticated;

  /// Native builds support Android and iOS only.
  static String get _platform {
    if (kIsWeb) return 'web';
    if (Platform.isAndroid) return 'android';
    if (Platform.isIOS) return 'ios';
    throw UnsupportedError('Push notifications require Android or iOS');
  }

  /// Initialize Firebase + notification channels. Missing config files
  /// (google-services.json / GoogleService-Info.plist) make init throw — we
  /// catch + warn so the app keeps running (push is optional).
  /// ADR-012 D1: nothing starts unless the release profile admits push.
  static Future<void> initialize() async {
    try {
      if (!await PushProviderGate.initializeFirebase()) return;
    } catch (e) {
      debugPrint(
        '[PushNotificationService] Firebase init failed — push notifications '
        'disabled. Ensure google-services.json / GoogleService-Info.plist is '
        'present in release builds. Error: $e',
      );
      return;
    }
    // The manifest/plist turn FCM auto-init off so nothing starts before the
    // gate; an admitted profile restores the SDK default.
    await FirebaseMessaging.instance.setAutoInitEnabled(true);
    await FirebaseMessaging.instance.requestPermission();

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
    FirebaseMessaging.onBackgroundMessage(handleBackgroundMessage);

    // Handle notification taps when app was terminated
    FirebaseMessaging.onMessageOpenedApp.listen(_handleNotificationOpen);
  }

  /// Register device token with backend.
  ///
  /// [api] must be the DI-provided [ApiClient] so the canonical platform-TLS
  /// endpoint policy and auth interceptors are in effect.
  static Future<void> registerToken(ApiClient api) async {
    if (!PushProviderGate.admitted) return;
    // Guard: Firebase may not have initialised (missing config files).
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) {
        // POST /notifications/device-token — body matches RegisterDeviceTokenDto.
        // A revocation observed here fails the registration instead of claiming
        // the device is bound to a session that no longer exists.
        await registerDeviceToken(api, token: token, platform: _platform);
      }
    } catch (e) {
      // Push is optional — the app works without it — but log so a
      // registration failure is observable rather than fully silent.
      debugPrint(
        '[PushNotificationService] device-token registration failed: $e',
      );
    }

    // Listen for token refresh
    FirebaseMessaging.instance.onTokenRefresh.listen((token) async {
      try {
        await registerDeviceToken(api, token: token, platform: _platform);
      } catch (e) {
        debugPrint(
          '[PushNotificationService] token-refresh register failed: $e',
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
    wakeEventFeedFromPush();
    // Show local notification when app is in foreground
    showLocalNotification(
      title: message.notification?.title ?? 'BrightPath',
      body: message.notification?.body ?? '',
      data: message.data,
    );
  }

  /// FCM tap while the app was backgrounded (onMessageOpenedApp).
  static void _handleNotificationOpen(RemoteMessage message) {
    _dispatch(message.data);
  }

  /// Local-notification tap (foreground notifications shown via the plugin).
  /// The payload is the JSON-encoded `data` map written by
  /// [showLocalNotification].
  static void _onNotificationTapped(NotificationResponse response) {
    final raw = response.payload;
    if (raw == null || raw.isEmpty) return;
    try {
      final data = jsonDecode(raw);
      if (data is Map<String, dynamic>) _dispatch(data);
    } catch (e) {
      debugPrint('[PushNotificationService] bad notification payload: $e');
    }
  }

  /// Cold-start tap: route from the message that launched the app, if any.
  static Future<void> _dispatchInitialMessage() async {
    if (!PushProviderGate.admitted) return;
    try {
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) _dispatch(initial.data);
    } catch (e) {
      debugPrint('[PushNotificationService] getInitialMessage failed: $e');
    }
  }

  /// Resolves [data] to a validated route and navigates, gated on auth.
  static void _dispatch(Map<String, dynamic> data) {
    wakeEventFeedFromPush();
    final route = routeFromData(data);
    if (route == null) return; // unknown/malformed → ignore (never blind-nav)
    if (_isAuthenticated != null && !_isAuthenticated!()) return;
    _navigate?.call(route);
  }

  /// Pure payload→route mapping (validated against the allow-list). For tests.
  @visibleForTesting
  static String? routeFromData(Map<String, dynamic> data) =>
      NotificationRouter.resolve(data);
}
