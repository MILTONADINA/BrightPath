import 'package:go_router/go_router.dart';

import 'screens/record_observation_screen.dart';
import 'screens/round_detail_screen.dart';
import 'screens/todays_rounds_screen.dart';
import 'screens/visitor_entry_screen.dart';

/// Feature 33 native routes (US-33.2, US-33.5). Registered inside the app
/// shell; access is still decided by the backend capability guard, and the
/// '/security' role-guard prefix in app_router_redirect.dart covers them all.
final List<GoRoute> securityRoundRoutes = [
  GoRoute(
    path: '/security/rounds',
    builder: (context, _) => const TodaysRoundsScreen(),
    routes: [
      GoRoute(
        path: ':roundId',
        builder: (context, state) =>
            RoundDetailScreen(roundId: state.pathParameters['roundId']!),
        routes: [
          GoRoute(
            path: 'observe',
            builder: (context, state) => RecordObservationScreen(
              roundId: state.pathParameters['roundId']!,
              initialCheckpoint: state.uri.queryParameters['checkpoint'],
            ),
          ),
        ],
      ),
    ],
  ),
  GoRoute(
    path: '/security/visitors/new',
    builder: (context, _) => const VisitorEntryScreen(),
  ),
];
