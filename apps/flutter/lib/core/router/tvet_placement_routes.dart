import 'package:go_router/go_router.dart';
import '../../features/tvet_placement/domain/placement_log_policy.dart';
import '../../features/tvet_placement/screens/placement_log_list_screen.dart';

/// feature-92 FR-014 / US-92.7: the learner placement log. Registered only
/// when the compile-time journey flag is on; [kTvetPlacementLogEnabled] is
/// `false` until the native release profile and offline bounds are approved,
/// so this list is empty and the route does not exist. Spread into the
/// shell's `routes` list. The entry form is pushed from the list screen.
final List<RouteBase> tvetPlacementRoutes = <RouteBase>[
  if (kTvetPlacementLogEnabled)
    GoRoute(
      path: '/tvet/placements/:placementId/log',
      builder: (context, state) => PlacementLogListScreen(
        placementId: state.pathParameters['placementId']!,
      ),
    ),
];
