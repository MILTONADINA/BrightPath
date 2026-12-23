// test/features/sync_repair/failed_send_words_test.dart
//
// Feature 27 FR-005 (ruled 2026-12-23): after a failed send of a record that IS
// kept, no words promise a later send the release will not make, and the record
// reads as held at once. What is sent without being kept is proved in
// `online_writers_test.dart`.

import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/database/app_database.dart' show AppDatabase;
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/features/security/screens/incident_save_service.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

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

Future<void> _signIn() async {
  final keys = FakeSecureStorage();
  await writeSyncSessionUserFence(keys, 'user-a');
  await writeSyncSessionTenantFence(keys, 'tenant-1');
  await writeSyncSessionOrganizationFence(keys, 'org-a');
  addTearDown(() => clearSyncSessionFence(keys));
}

/// The production incident writer over the production queue; the network
/// refuses.
Future<({WidgetRef ref, SyncQueueManager queue})> _app(
  WidgetTester tester,
) async {
  await _signIn();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final queue = driftSyncQueue(db, legacyStorage: FakeSecureStorage());
  await tester.runAsync(queue.init);
  late WidgetRef captured;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authProvider.overrideWith(
          () => SwitchingAuth(fakeOrganizationId: 'org-a'),
        ),
        syncQueueProvider.overrideWithValue(queue),
        apiClientProvider.overrideWithValue(RecordingBoundary()),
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
  return (ref: captured, queue: queue);
}

void main() {
  testWidgets('incident: a failed send leaves a held record, at once',
      (tester) async {
    final app = await _app(tester);
    await tester.runAsync(
      () => IncidentSaveService(app.ref).save(_incident),
    );

    expect(app.queue.all.single.organizationId, 'org-a');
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

  test('file upload: a failed send is held at once and promises nothing',
      () async {
    await _signIn();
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
    final photo = File('${outbox.path}/source.bin')..writeAsStringSync('bytes');
    var words = '';
    try {
      await service.upload(photo);
    } on FileUploadException catch (error) {
      words = error.message;
    }

    expect(words, contains('not sent'));
    expect(words, isNot(matches(_promise)));
    expect(queue.all.single.organizationId, 'org-a');
    expect(queue.all.single.status, SyncStatus.failed);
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
