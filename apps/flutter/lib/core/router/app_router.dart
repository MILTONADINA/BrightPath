import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../auth/auth_service.dart';
import '../../features/auth/screens/login_screen.dart';
import '../../features/auth/screens/identity_unavailable_screen.dart';
import '../../features/attendance/screens/attendance_list_screen.dart';
import '../../features/attendance/screens/attendance_detail_panels.dart';
import '../../features/grades/screens/grades_screen.dart';
import '../../features/grades/screens/grade_entry_screen.dart';
import '../../features/messaging/screens/messages_screen.dart';
import '../../features/messaging/screens/conversation_detail_screen.dart';
import '../../features/messaging/screens/new_conversation_screen.dart';
import '../../features/timetable/screens/timetable_screen.dart';
import 'offline_routes.dart';
import 'payment_routes.dart';
import 'tvet_placement_routes.dart';
import 'asset_routes.dart';
import '../../features/sync_repair/sync_routes.dart';
import '../../features/clinic/screens/clinic_visits_screen.dart';
import '../../features/clinic/screens/clinic_visit_form_screen.dart';
import '../../features/security/screens/round_form_screen.dart';
import '../../features/security/screens/incident_form_screen.dart';
import '../../features/security/screens/security_log_screen.dart';
import 'transport_routes.dart';
import '../../features/offline_attention/offline_attention_routes.dart';
import '../../features/security/security_routes.dart';
import 'auth_compliance_routes.dart';
import '../../features/security_trust/secure_connection_unavailable_view.dart';
import '../../features/offline_outbox/offline_outbox_screen.dart';
import '../../features/security_trust/security_trust_screen.dart';
export '../responsive/desktop_shell.dart' show AppShell;
import 'app_router_redirect.dart';
import '../offline/profile_unavailable_view.dart';
import '../monitoring/sentry_service.dart';
import '../capabilities/capability_admission.dart';
import '../capabilities/capability_app_shell.dart';
import '../capabilities/capability_destination_rules.dart';
import '../capabilities/capability_home_gate.dart';
import '../capabilities/capability_providers.dart';
import '../capabilities/capability_unavailable_screen.dart';
export 'app_router_redirect.dart'
    show matchesRoute, redirectForAuthState, roleGuards;

final routerProvider = Provider<GoRouter>((ref) {
  // Build the GoRouter ONCE and drive redirect re-evaluation via a
  // refreshListenable — do NOT ref.watch(authProvider) here. Watching rebuilt a
  // brand-new GoRouter on every auth emission (including the routine ~hourly
  // background TOKEN_REFRESHED), which reset navigation to '/login' → '/home'
  // and disposed the mounted screen, discarding unsaved offline form state.
  final refresh = ValueNotifier<int>(0);
  ref.onDispose(refresh.dispose);
  ref.listen(authProvider, (_, __) => refresh.value++);
  // Feature 41 FR-009: re-evaluate admission whenever the projection changes.
  ref.listen(capabilityProjectionProvider, (_, __) => refresh.value++);

  return GoRouter(
    initialLocation: '/login',
    // Breadcrumb-only observer; a no-op when Sentry is not active.
    observers: [SentryService.navigatorObserver],
    refreshListenable: refresh,
    redirect: (context, state) {
      // Read the CURRENT auth state at redirect time (the router is stable).
      final authState = ref.read(authProvider);
      final auth = redirectForAuthState(authState, state.matchedLocation);
      if (auth != null || state.matchedLocation == '/login') return auth;
      // Only the capability projection admits a gated route or deep link.
      final cap = readCapabilitySnapshot(ref);
      return capabilityRedirect(state.uri, cap.projection, cap.context);
    },
    // FR-003 / US-28.2: an unknown deep link renders the same typed
    // unavailable screen as an operation the school profile does not admit,
    // so a link cannot be used to probe which operations other profiles have.
    errorBuilder: (context, _) => ProfileUnavailableView(
      onContactSupport: () =>
          GoRouter.of(context).go(profileUnavailableSupportRoute),
      onGoHome: () => GoRouter.of(context).go('/home'),
    ),
    routes: [
      GoRoute(path: '/login', builder: (context, _) => const LoginScreen()),
      GoRoute(
        path: '/account/identity-unavailable',
        builder: (context, _) => const IdentityUnavailableScreen(),
      ),
      ...authComplianceRoutes,
      GoRoute(
        path: capabilityUnavailableRoute,
        builder: (context, state) => CapabilityUnavailableScreen(
          reason: state.uri.queryParameters['reason'],
        ),
      ),

      // Responsive shell: bottom nav on mobile, side rail on tablet/desktop
      ShellRoute(
        // Feature 80 US-80.5: secure-connection banner above authenticated content.
        builder: (context, _, child) => CapabilityAppShell(
          child: Column(
            children: [
              const SecureConnectionBanner(),
              Expanded(child: child),
            ],
          ),
        ),
        routes: [
          GoRoute(
            path: '/home',
            builder: (context, _) => const CapabilityGatedHome(),
          ),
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
              // Static 'new' must precede ':conversationId' so it resolves.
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
          ...tvetPlacementRoutes,
          ...offlineRoutes,
          ...assetRoutes,
          ...syncRoutes, // f57: sync status, conflicts, repair, preload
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
          ...transportRoutes,
          // Feature 25: "Needs attention", side states and their support route
          ...offlineAttentionRoutes,
          // Feature 33: assigned rounds, observations, visitor entry
          ...securityRoundRoutes,
          // Feature 39: typed outbox, reached from the sync status banner.
          GoRoute(
            path: kOfflineOutboxRoute,
            builder: (context, _) => const OfflineOutboxScreen(),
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
