import 'package:go_router/go_router.dart';

import '../offline_preload/screens/offline_preload_screen.dart';
import '../sync_conflicts/screens/local_conflicts_screen.dart';
import '../sync_conflicts/screens/sync_conflict_screen.dart';
import 'screens/sync_repair_screen.dart';

/// Offline status, conflict and repair routes (FR-021, FR-023, FR-024,
/// US-57.5, US-57.6) plus the offline preload screen. Mounted inside the
/// authenticated shell by core/router/app_router.dart. Navigation is a
/// presentation control only: NestJS re-authorizes every read and effect, and
/// effects stay denied by [syncRepairPolicyProvider] until the native profile
/// is approved.
final List<RouteBase> syncRoutes = [
  GoRoute(
    path: '/sync/conflicts',
    builder: (context, _) => const LocalConflictsScreen(),
    routes: [
      GoRoute(
        path: ':conflictId',
        builder: (context, state) => SyncConflictScreen(
          conflictId: state.pathParameters['conflictId']!,
        ),
      ),
    ],
  ),
  GoRoute(
    path: '/sync/repair',
    builder: (context, _) => const SyncRepairScreen(),
  ),
  GoRoute(
    path: '/offline/preload',
    builder: (context, _) => const OfflinePreloadScreen(),
  ),
];
