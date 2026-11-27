import 'package:go_router/go_router.dart';

import '../../features/transport/screens/transport_custody_screen.dart';
import '../../features/transport/screens/transport_incident_screen.dart';
import '../../features/transport/screens/transport_trips_screen.dart';

/// Feature 38 driver/attendant screens. No navigation entry advertises them:
/// the release profile does not admit transport, and the server denies it.
final transportRoutes = <RouteBase>[
  GoRoute(
    path: '/transport/trips',
    builder: (context, _) => const TransportTripsScreen(),
    routes: [
      GoRoute(
        path: ':tripId',
        builder: (context, state) => TransportCustodyScreen(
          tripId: state.pathParameters['tripId']!,
        ),
        routes: [
          GoRoute(
            path: 'incident',
            builder: (context, state) => TransportIncidentScreen(
              tripId: state.pathParameters['tripId']!,
            ),
          ),
        ],
      ),
    ],
  ),
];
