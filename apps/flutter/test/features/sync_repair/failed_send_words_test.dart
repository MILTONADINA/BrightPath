// test/features/sync_repair/failed_send_words_test.dart
//
// Feature 27 FR-005, school binding (ruled 2026-12-23): each online writer
// binds its record to the signed-in school or refuses it, and after a failed
// send no words promise a later send the release will not make. The record
// reads as held at once, in the production queue under the release rules.

import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/features/security/screens/observation_save_service.dart';
import 'package:brightpath/features/transport/data/transport_capture_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/features/security/data/observation_operation.dart';
import 'package:brightpath/features/security/screens/incident_save_service.dart';
import 'package:brightpath/features/transport/data/transport_copy.dart';
import 'package:brightpath/features/transport/data/transport_custody_payloads.dart';
import 'package:brightpath/features/transport/providers/transport_providers.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';
import 'conflict_exit_host.dart' show RecordingBoundary;
import 'reset_path_host.dart' show SwitchingAuth;

/// Words that promise a later send.
final _promise = RegExp(
  r'will (sync|be sent|send|retry|upload|confirm)|we will|automatic retry|'
  r'when (connected|the connection|you are online)',
  caseSensitive: false,
);

const _incident = <String, dynamic>{
  'id': '018f7777-7777-4777-8777-777777777777',
  'incident_type': 'Theft',
  'severity': 'high',
  'title': 'Stolen bike',
  'description': 'Bike missing from the rack',
  'location': 'Parking Lot',
  'occurred_at': '2026-08-10T09:15:00.000Z',
};

Future<void> _signIn({String? school = 'org-a'}) async {
  final keys = FakeSecureStorage();
  await writeSyncSessionUserFence(keys, 'user-a');
  await writeSyncSessionTenantFence(keys, 'tenant-1');
  await writeSyncSessionOrganizationFence(keys, school);
  addTearDown(() => clearSyncSessionFence(keys));
}

typedef _App = ({
  WidgetRef ref,
  SyncQueueManager queue,
  RecordingBoundary api,
});

/// The production store has no catalogue entry for a transport action and
/// refuses it, so that writer is checked against the plain queue.
bool _stores(String writer) => writer != 'transport capture';

/// The production writers over the production queue; the network refuses.
Future<_App> _app(
  WidgetTester tester, {
  String? school = 'org-a',
  bool stored = true,
}) async {
  await _signIn(school: school);
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final queue = stored
      ? driftSyncQueue(db, legacyStorage: FakeSecureStorage())
      : SyncQueueManager(
          storage: FakeSecureStorage(),
          lock: InMemorySyncQueueLock(),
        );
  await tester.runAsync(queue.init);
  final api = RecordingBoundary();
  late WidgetRef captured;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authProvider.overrideWith(
          () => SwitchingAuth(fakeOrganizationId: school),
        ),
        syncQueueProvider.overrideWithValue(queue),
        apiClientProvider.overrideWithValue(api),
        isOnlineProvider.overrideWithValue(true),
      ],
      child: Consumer(
        builder: (_, ref, __) {
          captured = ref;
          return const SizedBox();
        },
      ),
    ),
  );
  return (ref: captured, queue: queue, api: api);
}

Map<String, dynamic> _boarding() => transportBoardingPayload(
      tripId: '018f1111-1111-4111-8111-111111111111',
      eventId: '018f2222-2222-4222-8222-222222222222',
      studentId: '018f3333-3333-4333-8333-333333333333',
      capturedAt: DateTime.utc(2026, 10, 12, 6, 40),
    );

/// Each online writer: what it shows the person for one send.
final _writers = <String, Future<String> Function(_App)>{
  'incident': (app) async {
    final result = await IncidentSaveService(app.ref).save(_incident);
    return result.errorMessage ?? '';
  },
  'transport capture': (app) async {
    final result = await app.ref.read(transportCaptureServiceProvider).capture(
          transportBoardingOfflineAction,
          '018f2222-2222-4222-8222-222222222222',
          _boarding(),
        );
    return result.message;
  },
};

void main() {
  for (final MapEntry(key: name, value: send) in _writers.entries) {
    testWidgets('$name: with no school it is refused, said so, and not sent',
        (tester) async {
      final app = await _app(tester, school: null, stored: _stores(name));
      final shown = await tester.runAsync(() => send(app));

      expect(shown, contains('your school could not be confirmed'));
      expect(app.queue.all, isEmpty);
      expect(app.api.paths, isEmpty);
    });

    testWidgets('$name: the record a failed send leaves names the school',
        (tester) async {
      final app = await _app(tester, stored: _stores(name));
      await tester.runAsync(() => send(app));

      expect(app.queue.all.single.organizationId, 'org-a');
    });
  }

  testWidgets('incident: a failed send leaves a held record, at once',
      (tester) async {
    final app = await _app(tester);
    await tester.runAsync(() => _writers['incident']!(app));

    expect(app.queue.all.single.status, SyncStatus.failed);
    expect(app.queue.pending, isEmpty);
  });

  testWidgets('incident: the words after a failed send promise nothing',
      (tester) async {
    final app = await _app(tester);
    final result = await tester.runAsync(
      () => IncidentSaveService(app.ref).save(_incident),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () =>
                  showIncidentSaveSnackBar(context, result: result!),
              child: const Text('show'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('show'));
    await tester.pump();

    final words = tester
        .widgetList<Text>(
          find.descendant(
            of: find.byType(SnackBar),
            matching: find.byType(Text),
          ),
        )
        .map((text) => text.data ?? '')
        .join(' ');
    expect(words, contains('not sent'));
    expect(words, isNot(matches(_promise)));
  });

  testWidgets('transport: the words after a failed send promise nothing',
      (tester) async {
    final app = await _app(tester, stored: false);
    final shown = await tester.runAsync(
      () => _writers['transport capture']!(app),
    );

    expect(shown, contains('not been sent'));
    expect(shown, isNot(matches(_promise)));
  });

  test('observation: a send that stays unconfirmed writes the queue again',
      () async {
    final kept = <String>[];
    final settled = <String>[];
    final result = await ObservationSaveService.withDeps(
      send: (_) async => ObservationSyncOutcome.retry,
      isOnline: () => true,
      enqueue: (_) async {},
      complete: (id) async => settled.add(id),
      keep: (id) async => kept.add(id),
      tenantId: () => 'tenant-1',
      userId: () => 'user-a',
    ).record(
      roundId: '018f4444-4444-4444-8444-444444444444',
      checkpoint: 'Gate A',
      status: 'clear',
      locationPresent: false,
    );

    expect(result.savedOffline, isTrue);
    expect(kept, hasLength(1));
    expect(settled, isEmpty);
  });

  for (final online in [true, false]) {
    test(
        'transport ${online ? 'unconfirmed' : 'offline'}: the queue is written '
        'again after the capture stays unsent', () async {
      final kept = <String>[];
      final result = await TransportCaptureService(
        send: (_) async => throw DioException.connectionError(
          requestOptions: RequestOptions(path: '/transport'),
          reason: 'no route',
        ),
        isOnline: () => online,
        enqueue: (_) async {},
        complete: (_) async => fail('an unsent capture stays'),
        commit: (_) async => fail('nothing was confirmed'),
        keep: (id) async => kept.add(id),
        owner: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'user-a',
        ),
      ).capture(
        transportBoardingOfflineAction,
        '018f2222-2222-4222-8222-222222222222',
        _boarding(),
      );

      expect(result.state, TransportCaptureState.savedOnDevice);
      expect(kept, hasLength(1));
    });
  }

  test('no other saved-on-device words promise a later send', () {
    for (final words in [
      observationOutcomeMessage(ObservationSyncOutcome.retry),
      TransportCopy.savedOnDevice,
      TransportCopy.emergencyProcess,
    ]) {
      expect(words, isNot(matches(_promise)), reason: words);
    }
  });

  group('file upload', () {
    Future<({FileUploadService service, SyncQueueManager queue})> upload({
      String? school = 'org-a',
    }) async {
      await _signIn(school: school);
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final queue = driftSyncQueue(db, legacyStorage: FakeSecureStorage());
      await queue.init();
      final outbox = await Directory.systemTemp.createTemp('words_outbox_');
      addTearDown(() => outbox.delete(recursive: true));
      final service = FileUploadService(
        apiClient: _NoRoute(),
        isOnline: () => true,
        syncQueue: queue,
        currentTenantId: () => 'tenant-1',
        currentUserId: () => 'user-a',
        outbox: FileUploadOutbox(directory: () async => outbox),
      );
      return (service: service, queue: queue);
    }

    File photo() {
      final file = File('${Directory.systemTemp.path}/words_photo.bin')
        ..writeAsStringSync('bytes');
      addTearDown(() => file.deleteSync());
      return file;
    }

    test('with no school it is refused and said so', () async {
      final app = await upload(school: null);

      await expectLater(
        app.service.upload(photo()),
        throwsA(
          isA<FileUploadException>().having(
            (error) => error.message,
            'message',
            contains('your school could not be confirmed'),
          ),
        ),
      );
      expect(app.queue.all, isEmpty);
    });

    test('a failed send is held at once and promises nothing', () async {
      final app = await upload();
      late String words;
      try {
        await app.service.upload(photo());
      } on FileUploadException catch (error) {
        words = error.message;
      }

      expect(words, contains('not sent'));
      expect(words, isNot(matches(_promise)));
      expect(app.queue.all.single.organizationId, 'org-a');
      expect(app.queue.all.single.status, SyncStatus.failed);
    });
  });
}

/// Every upload step fails as an unreachable server does.
class _NoRoute extends ApiClient {
  _NoRoute() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async =>
      throw DioException.connectionError(
        requestOptions: RequestOptions(path: path),
        reason: 'no route',
      );
}
