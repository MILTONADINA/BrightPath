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
import '../../features/payments/presentation/screens/fee_balance_screen.dart';
import '../../features/payments/presentation/screens/payment_initiate_screen.dart';
import '../../features/payments/presentation/screens/payment_pending_screen.dart';
import '../../features/payments/presentation/screens/payment_result_screen.dart';
import '../../features/payments/domain/payment_model.dart';
import '../../features/clinic/screens/clinic_visits_screen.dart';
import '../../features/clinic/screens/clinic_visit_form_screen.dart';
import '../../features/security/screens/round_form_screen.dart';
import '../../features/security/screens/incident_form_screen.dart';
import '../../features/security/screens/security_log_screen.dart';

export '../responsive/desktop_shell.dart' show AppShell;

/// Routes that require specific roles. If the user lacks the required role
/// they are redirected to /home. Routes not listed here are accessible to any
/// authenticated user.
const _roleGuards = <String, List<String>>{
  '/attendance': ['teacher', 'admin', 'principal'],
  '/attendance/mark': ['teacher', 'admin', 'principal'],
  '/grades/entry': ['teacher', 'admin'],
  '/payments': ['parent', 'student'],
  '/clinic': ['nurse', 'admin', 'principal'],
  '/security': ['security', 'security_officer', 'admin', 'principal'],
};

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
  final authState = ref.watch(authProvider);

  return GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      final isLoggedIn = authState.status == AuthStatus.authenticated;
      final isLoginRoute = state.matchedLocation == '/login';

      if (!isLoggedIn && !isLoginRoute) return '/login';
      if (isLoggedIn && isLoginRoute) return '/home';

      // Role-based guards — only enforce for authenticated users
      if (isLoggedIn) {
        final location = state.matchedLocation;
        for (final entry in _roleGuards.entries) {
          if (matchesRoute(location, entry.key)) {
            final hasRole = authState.roles.any((r) => entry.value.contains(r));
            if (!hasRole) return '/home';
          }
        }
      }

      return null;
    },
    routes: [
      GoRoute(path: '/login', builder: (context, _) => const LoginScreen()),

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
          // Payment flow routes
          GoRoute(
            path: '/payments/fees/:studentId',
            builder: (context, state) => FeeBalanceScreen(
              studentId: state.pathParameters['studentId']!,
              studentName: state.uri.queryParameters['name'] ?? 'Student',
            ),
          ),
          GoRoute(
            path: '/payments/initiate',
            builder: (context, state) {
              final invoice = state.extra as Invoice?;
              if (invoice == null) {
                return const Scaffold(
                  body: Center(child: Text('No invoice selected')),
                );
              }
              return PaymentInitiateScreen(invoice: invoice);
            },
          ),
          GoRoute(
            path: '/payments/pending',
            builder: (context, state) {
              final invoice = state.extra as Invoice?;
              if (invoice == null) {
                return const Scaffold(
                  body: Center(child: Text('No invoice selected')),
                );
              }
              return PaymentPendingScreen(invoice: invoice);
            },
          ),
          GoRoute(
            path: '/payments/result',
            builder: (context, state) {
              final data = state.extra as Map<String, dynamic>?;
              if (data == null || data['invoice'] is! Invoice) {
                return const Scaffold(
                  body: Center(child: Text('No payment data available')),
                );
              }
              return PaymentResultScreen(
                invoice: data['invoice'] as Invoice,
                success: data['success'] as bool? ?? false,
                receiptNumber: data['receiptNumber'] as String?,
                error: data['error'] as String?,
              );
            },
          ),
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
