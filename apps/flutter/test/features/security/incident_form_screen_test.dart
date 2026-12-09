import 'package:brightpath/core/offline/native_offline_admission.dart';
import '../../helpers/offline_admission_fixtures.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/security/screens/incident_form_screen.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

/// Fake ApiClient that records every POST and optionally throws — keeps the
/// incident save off the network.
class _RecordingApiClient extends ApiClient {
  final List<({String path, dynamic data})> posts = [];
  bool shouldThrow = false;

  /// When set, only the call at this 0-based index throws (simulating a
  /// lost-response-after-commit on the first attempt, then a successful re-tap).
  int? throwOnlyOnIndex;

  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    final index = posts.length;
    posts.add((path: path, data: data));
    final shouldThrowThisCall =
        throwOnlyOnIndex != null ? index == throwOnlyOnIndex : shouldThrow;
    if (shouldThrowThisCall) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

/// Wraps the incident form in a GoRouter + ProviderScope with the providers its
/// save path reads. Tests inject a recording ApiClient so the POST is captured
/// instead of hitting a network.
Widget _buildForm({
  ApiClient? api,
  SyncQueueManager? queue,
  bool isOnline = true,
}) {
  final fakeStorage = FakeSecureStorage();
  final router = GoRouter(
    initialLocation: '/security/incident/new',
    routes: [
      GoRoute(
        path: '/security/incident/new',
        builder: (_, __) => const IncidentFormScreen(),
      ),
      GoRoute(
        path: '/security/log',
        builder: (_, __) => const Scaffold(body: Text('log')),
      ),
    ],
  );
  return ProviderScope(
    overrides: [
      apiClientProvider
          .overrideWithValue(api ?? ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(isOnline),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      if (queue != null) syncQueueProvider.overrideWithValue(queue),
      if (queue != null)
        offlineQueueGateProvider.overrideWithValue(admitAllOfflineGate()),
      authProvider.overrideWith(
        () => FakeAuthNotifier(
          fakeRoles: const ['security_guard'],
          fakeUserId: 'guard-1',
        ),
      ),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

// The form is taller than the default 800x600 test viewport, so the last
// ListView item (the Report button) would never be built. A tall surface lays
// out every field — including the button — so they are all findable.
Future<void> _pumpTallForm(
  WidgetTester tester, {
  ApiClient? api,
  SyncQueueManager? queue,
  bool isOnline = true,
}) async {
  final activeQueue = queue ??
      SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
  if (queue == null) await activeQueue.init();
  // The incident form (6 fields incl. a multiline description + the button) is
  // taller than the default viewport; a generously tall surface lays out every
  // item — including the button at the bottom of the lazy list — so all are
  // built and findable.
  await tester.binding.setSurfaceSize(const Size(800, 3000));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(
    _buildForm(api: api, queue: activeQueue, isOnline: isOnline),
  );
  await tester.pumpAndSettle();
}

/// Fills the four required fields (+ optional action taken). TextFormField
/// order in the form: type, title, description, location, action.
Future<void> _fillRequiredFields(WidgetTester tester, {String? action}) async {
  await tester.enterText(find.byType(TextFormField).at(0), 'Theft');
  await tester.enterText(find.byType(TextFormField).at(1), 'Stolen bike');
  await tester.enterText(
    find.byType(TextFormField).at(2),
    'Bike missing from the rack',
  );
  await tester.enterText(find.byType(TextFormField).at(3), 'Parking Lot');
  if (action != null) {
    await tester.enterText(find.byType(TextFormField).at(4), action);
  }
  await tester.pumpAndSettle();
}

void main() {
  group('IncidentFormScreen', () {
    testWidgets('renders the required fields and report button',
        (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Log Incident'), findsOneWidget);
      expect(find.text('Incident type *'), findsOneWidget);
      expect(find.text('Severity'), findsOneWidget);
      expect(find.text('Title *'), findsOneWidget);
      expect(find.text('Description *'), findsOneWidget);
      expect(find.text('Location *'), findsOneWidget);
      expect(
        find.widgetWithText(FilledButton, 'Report Incident'),
        findsOneWidget,
      );
    });

    testWidgets('shows validation errors when required fields are empty',
        (tester) async {
      await _pumpTallForm(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      expect(find.text('Incident type is required'), findsOneWidget);
      expect(find.text('Title is required'), findsOneWidget);
      expect(find.text('Description is required'), findsOneWidget);
      expect(find.text('Location is required'), findsOneWidget);
    });

    testWidgets('incident inputs enforce every backend text boundary',
        (tester) async {
      await _pumpTallForm(tester);
      final fields =
          tester.widgetList<TextField>(find.byType(TextField)).toList();

      expect(fields, hasLength(5));
      expect(fields.map((field) => field.maxLength).toList(), [
        255,
        255,
        5000,
        255,
        2000,
      ]);
      expect(
        fields.map((field) => field.maxLengthEnforcement).toList(),
        List.filled(5, MaxLengthEnforcement.enforced),
      );
    });

    testWidgets('severity dropdown defaults to "Low"', (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Low'), findsOneWidget);
    });

    testWidgets('severity dropdown offers and selects every severity',
        (tester) async {
      await _pumpTallForm(tester);

      await tester.tap(find.text('Low'));
      await tester.pumpAndSettle();

      // The open menu lists all four severities.
      expect(find.text('Medium'), findsOneWidget);
      expect(find.text('High'), findsOneWidget);
      expect(find.text('Critical'), findsOneWidget);

      await tester.tap(find.text('Critical').last);
      await tester.pumpAndSettle();

      // The field now shows the selection.
      expect(find.text('Critical'), findsOneWidget);
      expect(find.text('Low'), findsNothing);
    });

    testWidgets(
        'happy path POSTs the incident (with selected severity and action '
        'taken) and navigates to the log', (tester) async {
      final api = _RecordingApiClient();
      await _pumpTallForm(tester, api: api);

      await _fillRequiredFields(tester, action: 'Called the police');

      // Select severity High.
      await tester.tap(find.text('Low'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('High').last);
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      expect(api.posts, hasLength(1));
      expect(api.posts.single.path, '/security-ops/incidents');
      final body = api.posts.single.data as Map<String, dynamic>;
      expect(body['incident_type'], 'Theft');
      expect(body['severity'], 'high');
      expect(body['title'], 'Stolen bike');
      expect(body['description'], 'Bike missing from the rack');
      expect(body['location'], 'Parking Lot');
      expect(body['action_taken'], 'Called the police');
      // tenant_id + officer_id are server-derived — never sent.
      expect(body.containsKey('tenant_id'), isFalse);
      expect(body.containsKey('officer_id'), isFalse);

      expect(find.text('Incident reported'), findsOneWidget);
      // canPop() is false on the initial route → context.go('/security/log').
      expect(find.text('log'), findsOneWidget);
    });

    testWidgets('omits action_taken when the field is left empty',
        (tester) async {
      final api = _RecordingApiClient();
      await _pumpTallForm(tester, api: api);

      await _fillRequiredFields(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      final body = api.posts.single.data as Map<String, dynamic>;
      expect(body.containsKey('action_taken'), isFalse);
      expect(body['severity'], 'low'); // default severity
    });

    testWidgets('offline incident report is durably queued', (tester) async {
      final api = _RecordingApiClient()..shouldThrow = true;
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      await _pumpTallForm(
        tester,
        api: api,
        queue: queue,
        isOnline: false,
      );
      await _fillRequiredFields(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      expect(queue.all, hasLength(1));
      expect(queue.all.single.data['offlineAction'], 'createSecurityIncident');
      expect(queue.all.single.data['title'], 'Stolen bike');
      expect(queue.all.single.data['occurred_at'], isNotEmpty);
      expect(find.text('log'), findsOneWidget);
    });

    testWidgets(
        'non-connectivity save failure surfaces an error and stays on form',
        (tester) async {
      final api = _RecordingApiClient()..shouldThrow = true;
      await _pumpTallForm(tester, api: api);

      await _fillRequiredFields(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      expect(api.posts, hasLength(1));
      expect(
        find.textContaining('Failed to report incident:'),
        findsOneWidget,
      );
      // Still on the form — no navigation on failure.
      expect(find.text('Log Incident'), findsOneWidget);
      expect(find.text('log'), findsNothing);
    });

    testWidgets(
        'R19-06: a re-tap after a lost-response-after-commit re-sends the SAME '
        'idempotency id so the backend dedupes instead of double-inserting',
        (tester) async {
      // First POST throws (server committed the row but the 2xx was lost on 3G);
      // the guard re-taps Report and the second POST succeeds.
      final api = _RecordingApiClient()..throwOnlyOnIndex = 0;
      await _pumpTallForm(tester, api: api);

      await _fillRequiredFields(tester);

      // First attempt — fails, form stays open.
      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Failed to report incident:'), findsOneWidget);
      expect(find.text('Log Incident'), findsOneWidget);

      // Re-tap — same submission, succeeds this time.
      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      expect(api.posts, hasLength(2));
      final firstId = (api.posts[0].data as Map<String, dynamic>)['id'];
      final secondId = (api.posts[1].data as Map<String, dynamic>)['id'];
      final firstOccurredAt =
          (api.posts[0].data as Map<String, dynamic>)['occurred_at'];
      final secondOccurredAt =
          (api.posts[1].data as Map<String, dynamic>)['occurred_at'];
      expect(firstId, isNotNull);
      // The stable per-submission id is reused on the re-tap — without the fix
      // each createIncident call minted a fresh UUID and these would differ,
      // defeating the backend's id-keyed dedupe and inserting a duplicate.
      expect(
        secondId,
        firstId,
        reason:
            're-tap must reuse the same idempotency id so the server dedupes',
      );
      expect(firstOccurredAt, isNotNull);
      expect(secondOccurredAt, firstOccurredAt);
    });
  });
}
