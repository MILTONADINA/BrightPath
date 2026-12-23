// test/features/sync_repair/online_writers_test.dart
//
// Feature 27 FR-005, online actions (ruled 2026-12-23): an online action does
// not depend on whether its record can be kept. Each online writer runs over
// the production queue and store; only the network is substituted. A record is
// journaled only with a school and a catalogued operation; otherwise the action
// is sent with no journal entry, and a failed send leaves nothing behind.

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

/// The network: records what the device held when each request left.
class _Server extends ApiClient {
  _Server(this.queue) : super(storage: FakeSecureStorage());

  final SyncQueueManager queue;
  bool up = true;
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
      'https://cdn.example.test/file-1';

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

typedef _Writer = ({bool catalogued, Future<_Sent> Function(_App) send});

final _writers = <String, _Writer>{
  'incident': (
    catalogued: true,
    send: (app) async {
      final result = await IncidentSaveService(app.ref).save(const {
        'id': '018f7777-7777-4777-8777-777777777777',
        'incident_type': 'Theft',
        'severity': 'high',
        'title': 'Stolen bike',
        'description': 'Bike missing from the rack',
        'location': 'Parking Lot',
        'occurred_at': '2026-08-10T09:15:00.000Z',
      });
      return (
        path: '/security-ops/incidents',
        ok: result.success,
        words: result.errorMessage ?? '',
      );
    },
  ),
  'file upload': (
    catalogued: true,
    send: (app) async {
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
  ),
  'transport capture': (
    catalogued: false,
    send: (app) async {
      final result =
          await app.ref.read(transportCaptureServiceProvider).capture(
                transportBoardingOfflineAction,
                '018f2222-2222-4222-8222-222222222222',
                transportBoardingPayload(
                  tripId: '018f1111-1111-4111-8111-111111111111',
                  eventId: '018f2222-2222-4222-8222-222222222222',
                  studentId: '018f3333-3333-4333-8333-333333333333',
                  capturedAt: DateTime.utc(2026, 10, 12, 6, 40),
                ),
              );
      return (
        path: '/transport/trips/018f1111-1111-4111-8111-111111111111/boardings',
        ok: result.state.name == 'recorded',
        words: result.message,
      );
    },
  ),
  'observation': (
    catalogued: false,
    send: (app) async {
      final result = await ObservationSaveService(app.ref).record(
        roundId: '018f4444-4444-4444-8444-444444444444',
        checkpoint: 'Gate A',
        status: 'clear',
        locationPresent: false,
      );
      return (
        path: '/security-ops/rounds/018f4444-4444-4444-8444-444444444444/'
            'observations',
        ok: result.success,
        words: result.message,
      );
    },
  ),
};

/// Files the upload left behind in the staging area.
int _staged(_App app) {
  final dir = Directory('${app.outbox.path}/staged');
  return dir.existsSync()
      ? dir.listSync(recursive: true).whereType<File>().length
      : 0;
}

void main() {
  for (final MapEntry(key: name, value: writer) in _writers.entries) {
    group(name, () {
      if (writer.catalogued) {
        testWidgets('with a school it journals, then sends', (tester) async {
          final app = await _app(tester, school: 'org-a');
          final sent = await tester.runAsync(() => writer.send(app));

          expect(sent!.ok, isTrue, reason: sent.words);
          expect(app.server.held[sent.path], 1, reason: 'held while sending');
        });
      } else {
        testWidgets('with a school it sends and journals nothing',
            (tester) async {
          final app = await _app(tester, school: 'org-a');
          final sent = await tester.runAsync(() => writer.send(app));

          expect(sent!.ok, isTrue, reason: sent.words);
          expect(app.server.held[sent.path], 0);
          expect(app.queue.all, isEmpty);
        });

        testWidgets('a failed send with a school leaves nothing and says so',
            (tester) async {
          final app = await _app(tester, school: 'org-a', up: false);
          final sent = await tester.runAsync(() => writer.send(app));

          expect(sent!.ok, isFalse);
          expect(sent.words, startsWith(_nothingSaved));
          expect(app.queue.all, isEmpty);
        });
      }

      testWidgets('with no school it sends and journals nothing',
          (tester) async {
        final app = await _app(tester, school: null);
        final sent = await tester.runAsync(() => writer.send(app));

        expect(sent!.ok, isTrue, reason: sent.words);
        expect(app.server.held[sent.path], 0);
        expect(app.queue.all, isEmpty);
        expect(_staged(app), 0);
      });

      testWidgets('a failed send with no school leaves nothing and says so',
          (tester) async {
        final app = await _app(tester, school: null, up: false);
        final sent = await tester.runAsync(() => writer.send(app));

        expect(app.server.held, contains(sent!.path), reason: sent.words);
        expect(sent.ok, isFalse);
        expect(sent.words, startsWith(_nothingSaved));
        expect(app.queue.all, isEmpty);
        expect(_staged(app), 0);
      });
    });
  }

  testWidgets('incident: the snack bar says nothing was saved', (tester) async {
    final app = await _app(tester, school: null, up: false);
    late IncidentSaveResult result;
    await tester.runAsync(() async {
      result = await IncidentSaveService(app.ref).save(const {
        'id': '018f7777-7777-4777-8777-777777777777',
        'incident_type': 'Theft',
        'severity': 'high',
        'title': 'Stolen bike',
        'description': 'Bike missing from the rack',
        'location': 'Parking Lot',
        'occurred_at': '2026-08-10T09:15:00.000Z',
      });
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
}
