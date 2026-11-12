import 'package:go_router/go_router.dart';

import 'offline_attention_routes_paths.dart';
import 'offline_attention_screen.dart';
import 'offline_support_screen.dart';
import 'side_state_host_screen.dart';

export 'offline_attention_routes_paths.dart';

/// Feature 25 routes, spread into the authenticated shell of app_router.dart.
/// Any signed-in principal may open them: the list is scoped to the queue
/// owner, and an unknown side-state segment falls back to the support route.
final List<RouteBase> offlineAttentionRoutes = [
  GoRoute(
    path: offlineAttentionPath,
    builder: (context, _) => const OfflineAttentionScreen(),
  ),
  GoRoute(
    path: offlineSideStatePattern,
    builder: (context, state) {
      final side = parseSideState(state.pathParameters['state']);
      return side == null
          ? const OfflineSupportScreen()
          : SideStateHostScreen(state: side);
    },
  ),
  GoRoute(
    path: offlineSupportPath,
    builder: (context, state) => OfflineSupportScreen(
      from: parseSideState(state.uri.queryParameters['from']),
    ),
  ),
];
