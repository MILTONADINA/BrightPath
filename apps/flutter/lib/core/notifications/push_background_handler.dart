import 'package:firebase_messaging/firebase_messaging.dart';

/// Background-isolate entrypoint; notification display belongs to the OS.
/// Push payloads are never authoritative business data. The foreground app
/// reconciles from the NestJS feed, not from this isolate's payload.
@pragma('vm:entry-point')
Future<void> handleBackgroundMessage(RemoteMessage message) async {}
