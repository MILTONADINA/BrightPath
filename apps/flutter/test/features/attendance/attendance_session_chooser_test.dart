import 'dart:async';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
import 'package:brightpath/features/attendance/data/attendance_session_options.dart';
import 'package:brightpath/features/attendance/screens/attendance_detail_panels.dart';
import 'package:brightpath/features/attendance/screens/attendance_marking_body.dart';
import 'package:brightpath/features/attendance/screens/attendance_session_chooser.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _Teacher extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-1',
        tenantTimezone: 'Africa/Nairobi',
        roles: ['teacher'],
      );
}

const options = [
  AttendanceSessionOption(id: 'morning', label: 'morning'),
  AttendanceSessionOption(id: 'afternoon', label: 'afternoon'),
];
Object policy() => {'configuration': {
  'sessions': [{'id': 'morning'}, {'id': 'afternoon'}],
  'statuses': ['PRESENT', 'ABSENT'],
},};

Widget chooser({required Future<List<AttendanceSessionOption>> Function() load,
  bool online = true, Key? scope, AttendanceSessionBuilder? builder,}) => MaterialApp(
  home: Scaffold(body: AttendanceSessionChooser(key: scope, load: load,
    online: online, builder: builder ?? (id) => Text('Editor: $id'),),),
);

void main() {
  testWidgets('both attendance entry surfaces use the session chooser',
      (tester) async {
    final storage = FakeSecureStorage();
    final api = ApiClient(storage: storage);
    api.dio.interceptors.insert(
      0,
      InterceptorsWrapper(
        onRequest: (options, handler) => handler.resolve(
          Response<Object?>(
            requestOptions: options,
            statusCode: 200,
            data: policy(),
          ),
        ),
      ),
    );
    const surfaces = <Widget>[
      MarkAttendancePanel(
        classId: 'cohort-1', className: 'Grade 5A', studentCount: 1,),
      MarkAttendanceScreen(
        classId: 'cohort-1', className: 'Grade 5A', studentCount: 1,),
    ];
    for (final surface in surfaces) {
      await tester.pumpWidget(ProviderScope(
        key: UniqueKey(),
        overrides: [
          apiClientProvider.overrideWithValue(api),
          authProvider.overrideWith(_Teacher.new),
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(pendingCount: 0, failedCount: 0),),
        ],
        child: MaterialApp(home: Scaffold(body: surface)),
      ),);
      await tester.pumpAndSettle();
      expect(find.text('Choose attendance session'), findsOneWidget);
      expect(find.byType(AttendanceMarkingBody), findsNothing);
    }
  });

  testWidgets('loading has no selection or open action', (tester) async {
    final pending = Completer<List<AttendanceSessionOption>>();
    await tester.pumpWidget(chooser(load: () => pending.future));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.byType(FilledButton), findsNothing);
    pending.complete(options);
    await tester.pumpAndSettle();
  });

  testWidgets('none explains configuration without opening', (tester) async {
    await tester.pumpWidget(chooser(load: () async => []));
    await tester.pumpAndSettle();
    expect(find.textContaining('no configured attendance sessions'), findsOneWidget);
    expect(find.byType(FilledButton), findsNothing);
  });

  testWidgets('one still needs an explicit choice', (tester) async {
    await tester.pumpWidget(chooser(load: () async => [options.first]));
    await tester.pumpAndSettle();
    expect(find.text('Editor: morning'), findsNothing);
    await tester.tap(find.text('morning'));
    await tester.pumpAndSettle();
    expect(find.text('Editor: morning'), findsOneWidget);
  });

  testWidgets('several hand the chosen id and exact fields to the existing open transport', (tester) async {
    final posts = <Map<String, dynamic>>[];
    final paths = <String>[];
    Future<ConfiguredAttendanceRoster> open(String id) => loadConfiguredAttendanceRoster(
      get: (path, {query}) async {
        if (!path.endsWith('/roster')) return policy();
        expect(query, {'limit': 100});
        return {'data': <Object>[], 'meta': {'hasMore': false}};
      },
      post: (path, body) async {
        paths.add(path); posts.add(body);
        return {'id': 'session-1', 'roster_version': 2,
          'policy_version_id': 'policy-1', 'status': 'open',};
      },
      classId: 'cohort-1', sessionDate: '2026-12-21', openIntentId: 'open-1',
      configuredSessionId: id,
    );
    await tester.pumpWidget(chooser(load: () async => options,
      builder: (id) => FutureBuilder(future: open(id), builder: (_, snapshot) =>
        Text(snapshot.hasData ? 'Opened: $id' : 'Opening'),),),);
    await tester.pumpAndSettle();
    expect(posts, isEmpty);
    await tester.tap(find.text('afternoon'));
    await tester.pumpAndSettle();
    expect(find.text('Opened: afternoon'), findsOneWidget);
    expect(paths, ['/attendance/configured-sessions']);
    expect(posts.single, {'intent_id': 'open-1', 'cohort_id': 'cohort-1',
      'session_date': '2026-12-21', 'configured_session_id': 'afternoon',});
  });

  testWidgets('offline never reads or opens and can retry online', (tester) async {
    var reads = 0;
    Future<List<AttendanceSessionOption>> load() async { reads++; return options; }
    await tester.pumpWidget(chooser(load: load, online: false));
    await tester.pumpAndSettle();
    expect(find.textContaining('Reconnect to choose'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(reads, 0);
    await tester.pumpWidget(chooser(load: load));
    await tester.pumpAndSettle();
    expect(reads, 1);
    expect(find.text('afternoon'), findsOneWidget);
  });

  testWidgets('refused hides server details and offers a retry', (tester) async {
    var refused = true;
    await tester.pumpWidget(chooser(load: () async {
      if (refused) throw StateError('protected-learner-details');
      return options;
    },),);
    await tester.pumpAndSettle();
    expect(find.textContaining('Access may be refused'), findsOneWidget);
    expect(find.textContaining('protected-learner-details'), findsNothing);
    refused = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('morning'), findsOneWidget);
  });

  testWidgets('stale reads after connectivity or principal replacement cannot select', (tester) async {
    final old = Completer<List<AttendanceSessionOption>>();
    await tester.pumpWidget(chooser(load: () => old.future, scope: const ValueKey('owner-1')));
    await tester.pumpWidget(chooser(load: () async => [], online: false,
      scope: const ValueKey('owner-1'),),);
    old.complete(options);
    await tester.pumpAndSettle();
    expect(find.text('afternoon'), findsNothing);
    final stale = Completer<List<AttendanceSessionOption>>();
    await tester.pumpWidget(chooser(load: () => stale.future, scope: const ValueKey('owner-1')));
    await tester.pumpWidget(chooser(load: () async => [], scope: const ValueKey('owner-2')));
    stale.complete(options);
    await tester.pumpAndSettle();
    expect(find.text('afternoon'), findsNothing);
    expect(find.textContaining('no configured attendance sessions'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('losing connectivity while editing preserves marks', (tester) async {
    await tester.pumpWidget(chooser(load: () async => options,
      builder: (_) => const TextField(),),);
    await tester.pumpAndSettle();
    await tester.tap(find.text('morning'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'unsaved-1');
    await tester.pumpWidget(chooser(load: () async => options, online: false,
      builder: (_) => const TextField(),),);
    await tester.pumpAndSettle();
    expect(find.text('unsaved-1'), findsOneWidget);
  });

  test('invalid, removed or unchosen sessions never post', () async {
    for (final selected in [null, 'removed']) {
      await expectLater(loadConfiguredAttendanceRoster(get: (path, {query}) async => policy(),
        post: (path, body) async => fail('must not post'), classId: 'cohort-1',
        sessionDate: '2026-12-21', openIntentId: 'open-1', configuredSessionId: selected,),
        throwsA(isA<ConfiguredRosterRefusal>()),);
    }
    expect(attendanceSessionOptions({'data': policy()}).map((s) => s.id),
      ['morning', 'afternoon'],);
    for (final body in [null, {'configuration': {'sessions': [
      {'id': 'morning'}, {'id': 'morning'},],},},
      {'configuration': {'sessions': [{'id': ''}]}},]) {
      expect(() => attendanceSessionOptions(body), throwsA(isA<ConfiguredRosterRefusal>()));
    }
  });
}
