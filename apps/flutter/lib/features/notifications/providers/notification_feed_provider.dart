import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/capabilities/capability_providers.dart';
import '../data/generated_notification_feed.dart';
import '../domain/notification_feed.dart';

/// One feed per signed-in user, tenant and school (feature 09 NI-5). The
/// principal changes only with those identities, so a token refresh keeps the
/// instance, and the screen discards everything it holds when it changes. With
/// no principal the port is the unavailable one, which sends nothing.
final notificationFeedProvider = Provider<NotificationFeed>((ref) {
  if (ref.watch(capabilityPrincipalProvider) == null) {
    return const UnavailableNotificationFeed();
  }
  return GeneratedNotificationFeed(ref.watch(apiClientProvider).dio);
});
