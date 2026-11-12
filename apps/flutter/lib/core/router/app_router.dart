import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../auth/auth_service.dart';
import '../responsive/desktop_shell.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/auth/screens/identity_unavailable_screen.dart';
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
import '../../features/security_trust/secure_connection_unavailable_view.dart';
import '../../features/security_trust/security_trust_screen.dart';
export '../responsive/desktop_shell.dart' show AppShell;
import 'app_router_redirect.dart';
import '../monitoring/sentry_service.dart';
export 'app_router_redirect.dart'
    show matchesRoute, redirectForAuthState, roleGuards;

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
    // Breadcrumb-only observer; a no-op when Sentry is not active.
    observers: [SentryService.navigatorObserver],
    refreshListenable: refresh,
    redirect: (context, state) {
      // Read the CURRENT auth state at redirect time (the router is stable).
      final authState = ref.read(authProvider);
      return redirectForAuthState(authState, state.matchedLocation);
    },
    routes: [
      GoRoute(path: '/login', builder: (context, _) => const LoginScreen()),
      GoRoute(
        path: '/account/identity-unavailable',
        builder: (context, _) => const IdentityUnavailableScreen(),
      ),
      ...authComplianceRoutes,

      // Responsive shell: bottom nav on mobile, side rail on tablet/desktop
      ShellRoute(
        // Feature 80 US-80.5: secure-connection banner above authenticated content.
        builder: (context, _, child) => AppShell(
          child: Column(
            children: [
              const SecureConnectionBanner(),
              Expanded(child: child),
            ],
          ),
        ),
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
          // Feature 80 FR-018 / US-80.5: 'Security & connection' (any role).
          GoRoute(
            path: securityTrustRoute,
            builder: (context, _) => const SecurityTrustScreen(),
          ),
        ],
      ),
    ],
  );
});
