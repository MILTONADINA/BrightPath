// test/features/sync_repair/online_writers_test.dart
//
// Feature 27 FR-005, school binding (ruled 2026-12-23): a catalogued online
// action of a signed-in person with no school is still sent, with no journal
// entry. Each writer runs over the production queue and store; only the network
// is substituted. An operation outside the catalogue stays refused before it is
// sent.

import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' show AppDatabase;
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/features/security/screens/incident_save_service.dart';
import 'package:brightpath/features/security/screens/observation_save_service.dart';
import 'package:brightpath/features/transport/data/transport_custody_payloads.dart';
import 'package:brightpath/features/transport/providers/transport_providers.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../helpers/fake_secure_storage.dart';
import 'reset_path_host.dart' show SwitchingAuth;

/// The exact words of a failed send that left nothing on the device.
const _nothingSaved = 'Could not be sent. Nothing was saved on this device.';

const _incident = <String, dynamic>{
  'id': '018f7777-7777-4777-8777-777777777777',
  'incident_type': 'Theft',
  'severity': 'high',
  'title': 'Stolen bike',
  'description': 'Bike missing from the rack',
  'location': 'Parking Lot',
  'occurred_at': '2026-08-10T09:15:00.000Z',
};

/// The network: records what the device held when each request left.
class _Server extends ApiClient {
  _Server(this.queue) : super(storage: FakeSecureStorage());

  final SyncQueueManager queue;
  bool up = true;
  bool linkReady = true;
  final held = <String, int>{};

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    held[path] = queue.all.length;
    if (!up) {
      throw DioException.connectionError(
        requestOptions: RequestOptions(path: path),
        reason: 'no route',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
      data: <String, dynamic>{} as T,
    );
  }
}

/// The storage provider of an upload: the reservation, bytes and link.
class _Storage implements FileUploadProtocol {
  _Storage(this.server);

  final _Server server;

  @override
  Future<FileUploadCheckpoint> reserve(
    File file, {
    String? context,
    bool preserveDioException = false,
  }) async {
    server.held['/files/upload'] = server.queue.all.length;
    if (!server.up) {
      throw DioException.connectionError(
        requestOptions: RequestOptions(path: '/files/upload-url'),
        reason: 'no route',
      );
    }
    return FileUploadCheckpoint(
      path: 'tenant/uploads/photo.jpg',
      category: 'chat_attachment',
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: await file.length(),
      uploadUrl: 'https://storage.example.test/upload',
      uploadUrlExpiresAt: DateTime.now()
          .add(const Duration(minutes: 10))
          .millisecondsSinceEpoch,
    );
  }

  @override
  Future<void> put(
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    bool preserveDioException = false,
  }) async {}

  @override
  Future<String> confirm(
    FileUploadCheckpoint checkpoint, {
    bool preserveDioException = false,
  }) async =>
      'file-1';

  @override
  Future<String> fetchSignedUrl(
    String fileId, {
    bool preserveDioException = false,
  }) async =>
      server.linkReady ? 'https://cdn.example.test/file-1' : '';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

typedef _App = ({
  WidgetRef ref,
  SyncQueueManager queue,
  _Server server,
  Directory outbox,
});

Future<_App> _app(
  WidgetTester tester, {
  required String? school,
  bool up = true,
}) async {
  final keys = FakeSecureStorage();
  await writeSyncSessionUserFence(keys, 'user-a');
  await writeSyncSessionTenantFence(keys, 'tenant-1');
  await writeSyncSessionOrganizationFence(keys, school);
  addTearDown(() => clearSyncSessionFence(keys));
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final queue = driftSyncQueue(db, legacyStorage: FakeSecureStorage());
  await tester.runAsync(queue.init);
  final server = _Server(queue)..up = up;
  final outbox = Directory.systemTemp.createTempSync('writers_outbox_');
  addTearDown(() => outbox.deleteSync(recursive: true));
  late WidgetRef captured;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authProvider.overrideWith(
          () => SwitchingAuth(fakeOrganizationId: school),
        ),
        syncQueueProvider.overrideWithValue(queue),
        apiClientProvider.overrideWithValue(server),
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
  return (ref: captured, queue: queue, server: server, outbox: outbox);
}

/// One send by one writer: the request path, whether the person was told it
/// went, and the words shown if not.
typedef _Sent = ({String path, bool ok, String words});

/// The online writers whose operation the native catalogue names.
final _writers = <String, Future<_Sent> Function(_App)>{
  'incident': (app) async {
    final result = await IncidentSaveService(app.ref).save(_incident);
    return (
      path: '/security-ops/incidents',
      ok: result.success,
      words: result.errorMessage ?? '',
    );
  },
  'file upload': (app) async {
    final photo = File('${app.outbox.path}/source.jpg')
      ..writeAsStringSync('bytes');
    final service = FileUploadService(
      apiClient: app.server,
      protocol: _Storage(app.server),
      isOnline: () => true,
      syncQueue: app.queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-a',
      outbox: FileUploadOutbox(
        directory: () async => Directory('${app.outbox.path}/staged'),
      ),
    );
    try {
      await service.upload(photo);
      return (path: '/files/upload', ok: true, words: '');
    } on FileUploadException catch (error) {
      return (path: '/files/upload', ok: false, words: error.message);
    }
  },
};

/// Files the upload left behind in the staging area.
int _staged(_App app) {
  final dir = Directory('${app.outbox.path}/staged');
  return dir.existsSync()
      ? dir.listSync(recursive: true).whereType<File>().length
      : 0;
}

void main() {
  for (final MapEntry(key: name, value: send) in _writers.entries) {
    group(name, () {
      testWidgets('with a school it journals, then sends', (tester) async {
        final app = await _app(tester, school: 'org-a');
        final sent = await tester.runAsync(() => send(app));

        expect(sent!.ok, isTrue, reason: sent.words);
        expect(app.server.held[sent.path], 1, reason: 'held while sending');
      });

      testWidgets('with no school it sends and journals nothing',
          (tester) async {
        final app = await _app(tester, school: null);
        final sent = await tester.runAsync(() => send(app));

        expect(sent!.ok, isTrue, reason: sent.words);
        expect(app.server.held[sent.path], 0);
        expect(app.queue.all, isEmpty);
        expect(_staged(app), 0);
      });

      testWidgets('a failed send with no school leaves nothing and says so',
          (tester) async {
        final app = await _app(tester, school: null, up: false);
        final sent = await tester.runAsync(() => send(app));

        expect(app.server.held, contains(sent!.path), reason: sent.words);
        expect(sent.ok, isFalse);
        expect(sent.words, startsWith(_nothingSaved));
        expect(app.queue.all, isEmpty);
        expect(_staged(app), 0);
      });
    });
  }

  testWidgets('file upload with no school: no words promise a retry',
      (tester) async {
    // The bytes are confirmed but the link is not ready: an unkept upload has
    // nothing left that could try again.
    final app = await _app(tester, school: null);
    app.server.linkReady = false;
    final sent = await tester.runAsync(() => _writers['file upload']!(app));

    expect(sent!.words, _nothingSaved);
    expect(app.queue.all, isEmpty);
    expect(_staged(app), 0);
  });

  // The rule covers a missing school only. Any other reason a record cannot be
  // bound still refuses it before anything is sent.
  for (final (why, fence) in <(String, Future<void> Function())>[
    (
      'the session belongs to another person',
      () async {
        final keys = FakeSecureStorage();
        await writeSyncSessionUserFence(keys, 'user-b');
        await writeSyncSessionTenantFence(keys, 'tenant-1');
      },
    ),
    (
      'the session is still restoring',
      () async => markSyncSessionFenceHydrating()
    ),
  ]) {
    for (final MapEntry(key: name, value: send) in _writers.entries) {
      testWidgets('$name: nothing is sent while $why', (tester) async {
        final app = await _app(tester, school: null);
        await fence();
        final sent = await tester.runAsync(() => send(app));

        expect(sent!.ok, isFalse);
        expect(app.server.held, isEmpty);
        expect(app.queue.all, isEmpty);
        expect(_staged(app), 0);
      });
    }
  }

  testWidgets('incident: the snack bar says nothing was saved', (tester) async {
    final app = await _app(tester, school: null, up: false);
    late IncidentSaveResult result;
    await tester.runAsync(() async {
      result = await IncidentSaveService(app.ref).save(_incident);
    });
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () =>
                  showIncidentSaveSnackBar(context, result: result),
              child: const Text('show'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('show'));
    await tester.pump();

    expect(find.text(_nothingSaved), findsOneWidget);
  });

  for (final school in ['org-a', null]) {
    final session = school == null ? 'with no school' : 'with a school';

    testWidgets('transport capture stays refused before sending, $session',
        (tester) async {
      final app = await _app(tester, school: school);
      final result = await tester.runAsync(
        () => app.ref.read(transportCaptureServiceProvider).capture(
              transportBoardingOfflineAction,
              '018f2222-2222-4222-8222-222222222222',
              transportBoardingPayload(
                tripId: '018f1111-1111-4111-8111-111111111111',
                eventId: '018f2222-2222-4222-8222-222222222222',
                studentId: '018f3333-3333-4333-8333-333333333333',
                capturedAt: DateTime.utc(2026, 10, 12, 6, 40),
              ),
            ),
      );

      expect(result!.state.name, 'refused');
      expect(app.server.held, isEmpty);
      expect(app.queue.all, isEmpty);
    });

    testWidgets('observation stays refused before sending, $session',
        (tester) async {
      final app = await _app(tester, school: school);
      final result = await tester.runAsync(
        () => ObservationSaveService(app.ref).record(
          roundId: '018f4444-4444-4444-8444-444444444444',
          checkpoint: 'Gate A',
          status: 'clear',
          locationPresent: false,
        ),
      );

      expect(result!.success, isFalse);
      expect(app.server.held, isEmpty);
      expect(app.queue.all, isEmpty);
    });
  }
}
