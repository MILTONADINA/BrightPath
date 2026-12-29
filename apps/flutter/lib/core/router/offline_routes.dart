import 'package:go_router/go_router.dart';

import '../../features/offline/presentation/widgets/offline_section_with_preload_notice.dart';

/// Native Offline section route (feature 27 US-27.4). Spread into the shell's
/// `routes` list. The section lists only admitted operations, so the route
/// itself enables nothing.
final List<RouteBase> offlineRoutes = <RouteBase>[
  GoRoute(
    path: '/offline',
    builder: (context, _) => const OfflineSectionWithPreloadNotice(),
  ),
];
