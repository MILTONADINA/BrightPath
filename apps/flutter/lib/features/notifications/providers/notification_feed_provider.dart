import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../data/generated_notification_feed.dart';
import '../domain/notification_feed.dart';

/// One feed per signed-in user, tenant and school (feature 09 NI-5), so the
/// screen discards everything it holds when any of them changes.
///
/// A token refresh re-hydrates the session: the status passes through
/// `unknown` with the same user and tenant. That counts as signed in, as it
/// does for the router's redirect, so the refresh keeps the instance. With no
/// such session the port is the unavailable one, which sends nothing.
final notificationFeedProvider = Provider<NotificationFeed>((ref) {
  final (userId, tenantId, _) = ref.watch(
    authProvider.select((s) {
      final signedIn = s.status == AuthStatus.authenticated ||
          (s.status == AuthStatus.unknown && s.user != null);
      return signedIn
          ? (s.user?.id, s.tenantId, s.organizationId)
          : (null, null, null);
    }),
  );
  if (userId == null || tenantId == null) {
    return const UnavailableNotificationFeed();
  }
  return GeneratedNotificationFeed(ref.watch(apiClientProvider).dio);
});
