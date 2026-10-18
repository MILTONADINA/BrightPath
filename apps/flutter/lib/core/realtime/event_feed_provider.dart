import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';
import '../auth/auth_service.dart';
import 'durable_event_feed.dart';
import 'event_feed_gateway.dart';

/// Exactly one durable-feed transport for the active authenticated principal.
final durableEventFeedProvider = Provider<DurableEventFeedMultiplexer?>((ref) {
  final principal = ref.watch(
    authProvider.select(
      (auth) => (auth.status, auth.user?.id, auth.tenantId),
    ),
  );
  final userId = principal.$2;
  final tenantId = principal.$3;
  if (principal.$1 != AuthStatus.authenticated ||
      userId == null ||
      tenantId == null) {
    return null;
  }

  final gateway = NestEventFeedGateway(ref.read(apiClientProvider));
  final feed = DurableEventFeedMultiplexer(
    fetchPage: gateway.fetch,
    cursorStore: SharedPreferencesEventCursorStore(
      tenantId: tenantId,
      userId: userId,
    ),
    onError: (error, _) => debugPrint('[EventFeed] poll failed: $error'),
  );
  ref.onDispose(() => feed.dispose());
  return feed;
});
