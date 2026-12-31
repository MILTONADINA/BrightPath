import 'package:go_router/go_router.dart';

import 'screens/notification_inbox_screen.dart';

/// Feature 09 NI-10. Mounted inside the app shell, so the session redirect and
/// the capability admission apply to it as they do to its siblings.
final notificationRoutes = <RouteBase>[
  GoRoute(
    path: '/notifications',
    builder: (context, _) => const NotificationInboxScreen(),
  ),
];
