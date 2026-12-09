// US-41.4 (AC BP-UX-STATUS-CORRECTION-AC-001), native status half: after the
// app is killed while work is "Waiting to sync", the restart lists the same
// intent with text status, age, loss boundary and recovery action; no unsaved
// state shows a success tick; one throttled live region (no flood); no repeat
// for indeterminate work; no SnackBar as the only signal; no undo control.
import 'dart:convert';

import 'package:brightpath/core/offline/intent_status/intent_status_panel.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_record.dart';
import 'package:brightpath/core/offline/intent_status/intent_status_tile.dart'
    show intentStatusIcon;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../sync_service_test_helpers.dart' show InMemorySyncQueueLock;

const _t0 = 1767225600000;
int _now() => _t0 + 5 * 60 * 1000; // five minutes after queueing

IntentStatusRecord _record(String id, IntentStatusKey status) =>
    IntentStatusRecord(
      intentId: id,
      catalogueOperationId: 'backend:POST /api/v1/sync/record/:table',
      statusKey: status,
      firstSeenAtMs: _t0,
      recoveryActionKey: recoveryActionFor(status),
    );

Widget _host(Widget child) => MaterialApp(home: Scaffold(body: child));

Finder _liveRegions() => find.byWidgetPredicate(
  (w) => w is Semantics && w.properties.liveRegion == true,
);

String? _announced(WidgetTester tester) =>
    tester.widget<Semantics>(_liveRegions()).properties.label;

const _successIcons = [
  Icons.check,
  Icons.check_circle,
  Icons.check_circle_outline,
  Icons.done,
  Icons.done_all,
  Icons.cloud_done,
  Icons.cloud_done_outlined,
];

void main() {
  testWidgets('cold start lists the killed intent with text, age and action', (
    tester,
  ) async {
    final storage = FakeSecureStorage()
      ..seed(
        SyncQueuePersistence.storageKey,
        jsonEncode([
          SyncOperation(
            id: 'intent-1',
            type: SyncOperationType.create,
            table: 'attendance_records',
            entityId: 'rec-1',
            data: const {'id': 'rec-1', 'class_id': 'c', 'date': '2026-01-01'},
            tenantId: 'tenant-1',
            userId: 'user-a',
            timestamp: DateTime.now().millisecondsSinceEpoch - 3 * 60 * 1000,
          ).toJson(),
        ]),
      );
    // In-memory lock: a file lock would block under the widget-test fake zone.
    final queue = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await queue.init(); // the relaunched process
    await tester.pumpWidget(
      ProviderScope(
        overrides: [syncQueueProvider.overrideWithValue(queue)],
        child: _host(const IntentStatusPanel()),
      ),
    );
    expect(find.text('1 item not yet saved'), findsOneWidget);
    await tester.tap(find.text('Show details'));
    await tester.pump();
    expect(find.text('Waiting to sync, on this device only'), findsOneWidget);
    expect(find.text('Queued 3 minutes ago'), findsOneWidget);
    expect(find.textContaining('Kept on this device only'), findsOneWidget);
    expect(find.textContaining('send automatically'), findsOneWidget);
    for (final icon in _successIcons) {
      expect(find.byIcon(icon), findsNothing);
    }
    expect(find.byType(SnackBar), findsNothing);
  });

  test('no unsaved status maps to a success tick icon', () {
    for (final s in IntentStatusKey.values) {
      if (s == IntentStatusKey.committed) continue;
      expect(_successIcons, isNot(contains(intentStatusIcon(s))), reason: s.name);
    }
  });

  for (final status in IntentStatusKey.values) {
    if (status == IntentStatusKey.committed) continue;
    testWidgets('${status.name} renders text and age without a tick',
        (tester) async {
      await tester.pumpWidget(
        _host(
          IntentStatusPanelView(
            records: [_record('i-${status.name}', status)],
            clock: _now,
          ),
        ),
      );
      await tester.tap(find.text('Show details'));
      await tester.pump();
      for (final icon in _successIcons) {
        expect(find.byIcon(icon), findsNothing);
      }
      expect(find.text('Saved'), findsNothing);
      expect(find.text('Queued 5 minutes ago'), findsOneWidget);
    });
  }

  testWidgets('Saved appears only for the committed record', (tester) async {
    await tester.pumpWidget(
      _host(
        IntentStatusPanelView(
          records: [
            _record('p', IntentStatusKey.pending),
            _record('c', IntentStatusKey.committed),
          ],
          clock: _now,
        ),
      ),
    );
    await tester.tap(find.text('Show details'));
    await tester.pump();
    expect(find.text('Saved'), findsOneWidget);
    expect(find.byIcon(Icons.cloud_done_outlined), findsOneWidget);
    expect(find.text('1 item not yet saved'), findsOneWidget);
  });

  testWidgets('one live region for many items, announcements throttled', (
    tester,
  ) async {
    final records = ValueNotifier<List<IntentStatusRecord>>([
      _record('a', IntentStatusKey.pending),
    ]);
    await tester.pumpWidget(
      _host(
        ValueListenableBuilder<List<IntentStatusRecord>>(
          valueListenable: records,
          builder: (_, value, __) =>
              IntentStatusPanelView(records: value, clock: _now),
        ),
      ),
    );
    expect(_announced(tester), '1 item not yet saved');
    for (var n = 2; n <= 30; n++) {
      records.value = [
        for (var i = 0; i < n; i++) _record('r$i', IntentStatusKey.pending),
      ];
      await tester.pump(const Duration(milliseconds: 100));
    }
    await tester.tap(find.text('Show details'));
    await tester.pump();
    expect(_liveRegions(), findsOneWidget);
    expect(find.text('30 items not yet saved'), findsOneWidget);
    expect(_announced(tester), '1 item not yet saved');
    await tester.pump(const Duration(seconds: 10));
    expect(_announced(tester), '30 items not yet saved');
  });

  testWidgets('indeterminate work offers no repeat button', (tester) async {
    await tester.pumpWidget(
      _host(
        IntentStatusPanelView(
          records: [_record('u', IntentStatusKey.indeterminate)],
          onRetryFailed: () {},
          clock: _now,
        ),
      ),
    );
    await tester.tap(find.text('Show details'));
    await tester.pump();
    expect(
      find.text('Outcome unknown, check before repeating'),
      findsOneWidget,
    );
    expect(find.textContaining('Do not enter it again'), findsOneWidget);
    // Only the details toggle: no repeat, retry, undo or discard control.
    expect(find.byType(TextButton), findsOneWidget);
    expect(find.text('Send failed again'), findsNothing);
    expect(find.textContaining('Undo'), findsNothing);
  });

  testWidgets('failed work is re-sent through one same-intent action', (
    tester,
  ) async {
    var retried = 0;
    await tester.pumpWidget(
      _host(
        IntentStatusPanelView(
          records: [
            _record('f1', IntentStatusKey.failed),
            _record('f2', IntentStatusKey.failed),
          ],
          onRetryFailed: () => retried++,
          clock: _now,
        ),
      ),
    );
    expect(find.text('Send failed again'), findsOneWidget);
    await tester.tap(find.text('Send failed again'));
    expect(retried, 1);
    expect(find.byType(SnackBar), findsNothing);
  });

  testWidgets('each item exposes its full status to assistive technology', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      _host(
        IntentStatusPanelView(
          records: [_record('q', IntentStatusKey.quarantined)],
          clock: _now,
        ),
      ),
    );
    await tester.tap(find.text('Show details'));
    await tester.pump();
    expect(
      find.bySemanticsLabel(
        RegExp(
          r'^Held on this device, access changed\. Queued 5 minutes ago\. '
          r'.*Contact your school administrator\.$',
        ),
      ),
      findsOneWidget,
    );
    final toggle = tester.getSize(find.byType(TextButton));
    expect(toggle.height, greaterThanOrEqualTo(48));
    expect(toggle.width, greaterThanOrEqualTo(48));
    handle.dispose();
  });

  testWidgets('renders nothing when every intent is saved', (tester) async {
    await tester.pumpWidget(
      _host(
        IntentStatusPanelView(
          records: [_record('c', IntentStatusKey.committed)],
          clock: _now,
        ),
      ),
    );
    expect(find.text('Show details'), findsNothing);
    expect(_liveRegions(), findsNothing);
  });
}
