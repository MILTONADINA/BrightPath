// b0101 native-replay (feature 57, P4-35): under a release profile that admits
// attendance.upsert, the register screen saves through the typed intents.
//
// Real code: the register screen, the intent save functions, the Drift store,
// the dispatcher and the roster/snapshot caches. Faked: the signed-in user,
// connectivity, HTTP, the transport and the sealer. The admitting gate is a
// TEST override; the shipped gate stays disabled.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_save_outcome.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:brightpath/features/attendance/data/attendance_roster_loader.dart';
import 'package:brightpath/features/attendance/screens/attendance_marking_body.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../core/offline/intent/intent_test_support.dart';
import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

const _day = '2026-11-12';
const _serverRecord = '66666666-6666-4666-8666-666666666666';
const _seen = '2026-11-12T08:00:00.000Z';
const _waiting = 'Saved on this phone. It will be sent later.';
final _status = find.byKey(const Key('attendance-intent-status'));
final _save = find.byKey(const Key('attendance-save-primary'));

class _Teacher extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        tenantTimezone: 'Africa/Nairobi',
        organizationId: 'school-1',
        user: User(
          id: 'teacher-a',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

class _Api extends ApiClient {
  _Api() : super(storage: FakeSecureStorage());

  bool offline = false;
  Map<String, dynamic>? record;
  final posts = <String>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (offline) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    final Object data = path == '/students'
        ? <Map<String, dynamic>>[
            for (final (id, name) in [
              (studentA, 'Amara'),
              (studentB, 'Baraka'),
            ])
              {'id': id, 'first_name': name, 'last_name': 'O'},
          ]
        : <Map<String, dynamic>>[if (record != null) record!];
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(path);
    throw DioException(requestOptions: RequestOptions(path: path));
  }
}

class _Phone {
  _Phone(this.tester);

  final WidgetTester tester;
  final db = memoryDb();
  final api = _Api();
  final sealer = FakeSealer();
  FakeTransport transport = FakeTransport();

  /// The old queue: still read and sent, never written for attendance.
  final legacy = isolatedSyncQueue(storage: FakeSecureStorage());
  bool online = false;
  ProviderContainer? container;

  Future<void> settle() async {
    for (var i = 0; i < 5; i++) {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 20)),
      );
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  /// One online visit fills the roster and snapshot caches.
  Future<void> seed() => tester.runAsync(
        () => loadAttendanceRoster(
          api: api,
          dao: db.studentsDao,
          attendanceDao: db.attendanceDao,
          tenantId: 'tenant-1',
          classId: classA,
          calendarDay: _day,
        ),
      );

  /// A fresh app process over the same database.
  Future<void> open() async {
    await close();
    api.offline = !online;
    final next = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_Teacher.new),
        apiClientProvider.overrideWithValue(api),
        appDatabaseProvider.overrideWithValue(db),
        studentsDaoProvider.overrideWithValue(db.studentsDao),
        attendanceDaoProvider.overrideWithValue(db.attendanceDao),
        intentPayloadSealerProvider.overrideWithValue(sealer),
        intentReleaseGateProvider.overrideWithValue(gateAll),
        intentTransportProvider.overrideWithValue(transport),
        intentCaptureLeaseProvider.overrideWithValue(AdmittingCaptureLease()),
        intentSessionGenerationProvider.overrideWithValue(
          () async => 'generation-1',
        ),
        isOnlineProvider.overrideWith((_) => online),
        syncQueueProvider.overrideWithValue(legacy),
        syncStateProvider.overrideWithValue(
          const SyncState(pendingCount: 0, failedCount: 0),
        ),
        tenantClockProvider.overrideWithValue(
          TenantClock(
            'Africa/Nairobi',
            instant: () => DateTime.utc(2026, 11, 12, 9),
          ),
        ),
      ],
    );
    container = next;
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: next,
        child: const MaterialApp(
          home: Scaffold(
            body: AttendanceMarkingBody(
              classId: classA,
              className: 'Grade 5A',
              studentCount: 2,
            ),
          ),
        ),
      ),
    );
    await settle();
  }

  Future<void> close() async {
    if (container == null) return;
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 1));
    container!.dispose();
    container = null;
  }

  Future<void> mark(String label) async {
    for (var i = 0; i < 2; i++) {
      await tester.tap(find.widgetWithText(ChoiceChip, label).at(i));
      await tester.pump();
    }
  }

  Future<void> save() async {
    await tester.tap(_save);
    await settle();
  }

  Future<void> reconnect() async {
    online = true;
    api.offline = false;
    await tester.runAsync(
      () => container!.read(intentDispatcherProvider).drain(),
    );
    await settle();
  }

  Future<int> rows() async =>
      (await tester.runAsync(() => db.select(db.offlineIntents).get()))!.length;

  Future<void> finish() async {
    await close();
    await tester.runAsync(db.close);
  }

  String get statusText => tester
      .widget<Text>(find.descendant(of: _status, matching: find.byType(Text)))
      .data!;
}

void main() {
  testWidgets(
      'AC1: marked offline, app rebuilt, one request, screen says saved',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    await phone.seed();
    phone.online = false;
    await phone.open();
    await phone.mark('Present');
    await phone.save();
    expect(phone.statusText, _waiting);

    await phone.open();
    expect(phone.statusText, _waiting);
    await phone.reconnect();

    expect(phone.transport.sentBatches, hasLength(1));
    final sent = phone.transport.sentBatches.single.single;
    expect(sent['operation_id'], 'attendance_records.upsert');
    expect(sent['base_version'], isNull);
    expect(phone.statusText, startsWith('Saved.'));
    expect(phone.api.posts, isEmpty);

    // Closed and opened again: nothing is sent a second time.
    await phone.open();
    await phone.reconnect();
    expect(phone.transport.sentBatches, hasLength(1));
    expect(phone.legacy.all, isEmpty);
    await phone.finish();
  });

  testWidgets('AC2: a refused mark stays visible with the reason',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    phone.transport = FakeTransport(
      onBatch: (intents) =>
          FakeTransport.replyAll(intents, IntentState.unauthorized),
    );
    await phone.seed();
    phone.online = false;
    await phone.open();
    await phone.mark('Absent');
    await phone.save();
    await phone.open();
    await phone.reconnect();

    final reason = intentAttentionMessage(IntentState.unauthorized);
    expect(phone.statusText, reason);
    // Both learners still show the mark, also after another restart.
    await phone.open();
    expect(phone.statusText, reason);
    final absent = tester.widgetList<ChoiceChip>(
      find.widgetWithText(ChoiceChip, 'Absent'),
    );
    expect(absent.map((chip) => chip.selected), [true, true]);
    expect(await phone.rows(), 1);
    await phone.finish();
  });

  testWidgets('AC3: two presses give one intent, and none while it waits',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    await phone.seed();
    phone.online = false;
    await phone.open();
    await phone.mark('Present');
    await tester.tap(_save);
    await tester.tap(_save);
    await phone.settle();
    expect(await phone.rows(), 1);

    // While it waits the register cannot be edited or saved again, so an
    // undone or changed edit adds no second intent.
    await phone.open();
    expect(find.byType(ChoiceChip), findsNothing);
    expect(find.byIcon(Icons.undo), findsNothing);
    await phone.save();
    expect(await phone.rows(), 1);
    await phone.finish();
  });

  testWidgets('a loaded register is corrected with the version the teacher saw',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    phone.api.record = {
      'id': _serverRecord,
      'updated_at': _seen,
      'attendance_entries': [
        {'student_id': studentA, 'status': 'present'},
        {'student_id': studentB, 'status': 'present'},
      ],
    };
    await phone.seed();
    phone.online = false;
    await phone.open();
    await phone.mark('Absent');
    await phone.save();
    await phone.reconnect();

    final sent = phone.transport.sentBatches.single.single;
    expect(sent['record_id'], _serverRecord);
    expect(sent['base_version'], _seen);
    await phone.finish();
  });

  testWidgets('"not configured" keeps the intent and uses no other route',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    phone.transport = FakeTransport(
      onBatch: (intents) => FakeTransport.replyAll(
        intents,
        IntentState.pending,
        'IDEMPOTENCY.WINDOW.NOT_CONFIGURED',
      ),
    );
    await phone.open();
    await phone.mark('Present');
    await phone.save();

    expect(phone.statusText, _waiting);
    expect(phone.transport.sentBatches, hasLength(1));
    expect(await phone.rows(), 1);
    expect(phone.api.posts, isEmpty);
    await phone.finish();
  });

  testWidgets('a correction needs the id the server gave the register',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    // A register as an older cache kept it: a version and no id.
    phone.api.record = {
      'updated_at': _seen,
      'attendance_entries': const <Object>[],
    };
    await phone.seed();
    phone.online = false;
    await phone.open();

    expect(phone.statusText, startsWith('This register cannot be corrected'));
    expect(find.byType(ChoiceChip), findsNothing);
    expect(await phone.rows(), 0);
    await phone.finish();
  });

  testWidgets('once the server register moved on, its marks are shown again',
      (tester) async {
    final phone = _Phone(tester)..online = true;
    await phone.open();
    await phone.mark('Present');
    await phone.save();
    expect(phone.statusText, startsWith('Saved.'));

    phone.api.record = {
      'id': _serverRecord,
      'updated_at': _seen,
      'attendance_entries': [
        {'student_id': studentA, 'status': 'absent'},
        {'student_id': studentB, 'status': 'absent'},
      ],
    };
    await phone.open();
    expect(_status, findsNothing);
    final absent = tester.widgetList<ChoiceChip>(
      find.widgetWithText(ChoiceChip, 'Absent'),
    );
    expect(absent.map((chip) => chip.selected), [true, true]);
    await phone.finish();
  });
}
