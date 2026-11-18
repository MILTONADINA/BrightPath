import 'package:go_router/go_router.dart';

import '../../features/assets/screens/asset_scan_screen.dart';
import '../../features/assets/screens/handover_ack_screen.dart';

/// Feature 58 native asset routes (US-58.6 scanner, US-58.2 handover
/// acknowledgement). Spread into the shell's `routes` list. Both screens are
/// deny-by-default: until the native release profile admits the operation
/// they render "Not available in this release" and make no request.
final List<RouteBase> assetRoutes = <RouteBase>[
  GoRoute(
    path: '/assets/scan',
    builder: (context, _) => const AssetScanScreen(),
  ),
  GoRoute(
    path: '/assets/handovers/:handoverId/acknowledge',
    builder: (context, state) =>
        HandoverAckScreen(handoverId: state.pathParameters['handoverId']!),
  ),
];
