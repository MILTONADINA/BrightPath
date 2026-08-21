import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../auth/auth_service.dart';
import '../responsive/desktop_shell.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/dashboard/screens/role_home.dart';
import '../../features/attendance/screens/attendance_list_screen.dart';
import '../../features/attendance/screens/attendance_detail_panels.dart';
import '../../features/grades/screens/grades_screen.dart';
import '../../features/grades/screens/grade_entry_screen.dart';
import '../../features/messaging/screens/messages_screen.dart';
import '../../features/messaging/screens/conversation_detail_screen.dart';
import '../../features/messaging/screens/new_conversation_screen.dart';
import '../../features/timetable/screens/timetable_screen.dart';
import 'payment_routes.dart';
import '../../features/clinic/screens/clinic_visits_screen.dart';
import '../../features/clinic/screens/clinic_visit_form_screen.dart';
import '../../features/security/screens/round_form_screen.dart';
import '../../features/security/screens/incident_form_screen.dart';
import '../../features/security/screens/security_log_screen.dart';
import 'auth_compliance_routes.dart';
import '../auth/role_implications.dart';

export '../responsive/desktop_shell.dart' show AppShell;

/// Routes that require specific roles. If the user lacks the required role
/// they are redirected to /home. Routes not listed here are accessible to any
/// authenticated user.
const _roleGuards = <String, List<String>>{
  '/attendance': ['teacher', 'admin'],
  '/attendance/mark': ['teacher', 'admin'],
  '/grades/entry': ['teacher', 'admin'],
  '/payments': ['parent', 'student'],
  '/clinic': ['nurse', 'admin', 'principal'],
  '/security': ['security', 'security_officer', 'admin', 'principal'],
};

/// Pure redirect decision shared by the router and offline cold-start tests.
@visibleForTesting
String? redirectForAuthState(AuthState authState, String location) {
  final compliance = redirectForCompliance(authState, location);
  if (compliance.handled) return compliance.redirect;
  final isHydratingSession =
      authState.status == AuthStatus.unknown && authState.user != null;
  // R89 only needs to retain the deep link when a real session has no roles to
  // judge yet. A blanket `unknown` grant let signed-out users skip login and
  // let every token refresh bypass role guards for its hydration window.
  if (isHydratingSession && authState.roles.isEmpty) return null;

  final isLoggedIn =
      authState.status == AuthStatus.authenticated || isHydratingSession;
  final isLoginRoute = location == '/login';

  if (!isLoggedIn && !isLoginRoute) return '/login';
  if (isLoggedIn && isLoginRoute) return '/home';

  // Role guards also apply while a known session refreshes with retained roles.
  if (isLoggedIn) {
    for (final entry in _roleGuards.entries) {
      if (matchesRoute(location, entry.key)) {
        // Expanded, not raw: GET /auth/roles returns the ASSIGNED set, and the
        // backend expands class_teacher -> teacher before it evaluates
        // @Roles(...). Matching the raw list locked a form teacher out of
        // attendance and grade entry, which the backend would have allowed.
        final hasRole = expandRoleImplications(
          authState.roles,
        ).any((r) => entry.value.contains(r));
        if (!hasRole) return '/home';
      }
    }
  }
  return null;
}

/// Returns true when [location] matches or is a child of [pattern].
@visibleForTesting
bool matchesRoute(String location, String pattern) {
  if (location == pattern) return true;
  // Match sub-routes, e.g. /payments/fees/123 matches '/payments'
  return location.startsWith('$pattern/');
}

/// Public alias of [_roleGuards] for tests.
@visibleForTesting
Map<String, List<String>> get roleGuards => _roleGuards;

final routerProvider = Provider<GoRouter>((ref) {
  // Build the GoRouter ONCE and drive redirect re-evaluation via a
  // refreshListenable — do NOT ref.watch(authProvider) here. Watching rebuilt a
  // brand-new GoRouter on every auth emission (including the routine ~hourly
  // background TOKEN_REFRESHED), which reset navigation to '/login' → '/home'
  // and disposed the mounted screen, silently discarding unsaved offline form
  // state (attendance marks, clinic/incident forms, grade entries, drafts).
  final refresh = ValueNotifier<int>(0);
  ref.onDispose(refresh.dispose);
  ref.listen(authProvider, (_, __) => refresh.value++);

  return GoRouter(
    initialLocation: '/login',
    refreshListenable: refresh,
    redirect: (context, state) {
      // Read the CURRENT auth state at redirect time (the router is stable).
      final authState = ref.read(authProvider);
      return redirectForAuthState(authState, state.matchedLocation);
    },
    routes: [
      GoRoute(path: '/login', builder: (context, _) => const LoginScreen()),
      ...authComplianceRoutes,

      // Responsive shell: bottom nav on mobile, side rail on tablet/desktop
      ShellRoute(
        builder: (context, _, child) => AppShell(child: child),
        routes: [
          GoRoute(path: '/home', builder: (context, _) => const RoleHome()),
          GoRoute(
            path: '/attendance',
            builder: (context, _) => const AttendanceListScreen(),
          ),
          GoRoute(
            path: '/attendance/mark',
            builder: (context, state) {
              final extra = state.extra as Map<String, dynamic>? ?? {};
              return MarkAttendanceScreen(
                classId: extra['classId'] as String? ?? '',
                className: extra['className'] as String? ?? 'Class',
                studentCount: extra['studentCount'] as int? ?? 0,
              );
            },
          ),
          GoRoute(
            path: '/grades',
            builder: (context, _) => const GradesScreen(),
          ),
          GoRoute(
            path: '/grades/entry',
            builder: (context, _) => const GradeEntryScreen(),
          ),
          GoRoute(
            path: '/messages',
            builder: (context, _) => const MessagesScreen(),
            routes: [
              // Static 'new' route must precede the ':conversationId' param
              // route so the compose screen resolves instead of being treated
              // as a conversation id.
              GoRoute(
                path: 'new',
                builder: (context, _) => const NewConversationScreen(),
              ),
              GoRoute(
                path: ':conversationId',
                builder: (context, state) => ConversationDetailScreen(
                  conversationId: state.pathParameters['conversationId']!,
                ),
              ),
            ],
          ),
          GoRoute(
            path: '/timetable',
            builder: (context, _) => const TimetableScreen(),
          ),
          // Payment flow routes (extracted to payment_routes.dart)
          ...paymentRoutes,
          // Nurse clinic (offline-capable logging via the sync queue)
          GoRoute(
            path: '/clinic/visits',
            builder: (context, _) => const ClinicVisitsScreen(),
          ),
          GoRoute(
            path: '/clinic/visit/new',
            builder: (context, _) => const ClinicVisitFormScreen(),
          ),
          // Campus security (rounds offline-capable; incidents online)
          GoRoute(
            path: '/security/round/new',
            builder: (context, _) => const RoundFormScreen(),
          ),
          GoRoute(
            path: '/security/incident/new',
            builder: (context, _) => const IncidentFormScreen(),
          ),
          GoRoute(
            path: '/security/log',
            builder: (context, _) => const SecurityLogScreen(),
          ),
        ],
      ),
    ],
  );
});
