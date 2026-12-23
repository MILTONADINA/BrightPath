import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/notification_feed.dart';

/// Bind a generated-client adapter here, one instance per signed-in session:
/// the screen discards everything it holds when this value changes.
final notificationFeedProvider = Provider<NotificationFeed>(
  (ref) => const UnavailableNotificationFeed(),
);
