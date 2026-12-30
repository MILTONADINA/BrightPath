// FR-005 (BP-UX-STATE-MODEL-001, AC BP-UX-STATE-MODEL-AC-001): one explicit
// view-state model; load failure is never empty; pending is never committed.
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/view_state/view_state.dart';
import 'package:brightpath/core/view_state/view_state_copy.dart';
import 'package:brightpath/core/view_state/view_state_from_failure.dart';
import 'package:brightpath/core/view_state/view_state_view.dart';

final _now = DateTime.utc(2026, 11, 12, 10);

Widget _host(ViewState<List<String>> state, {ViewStateActions? actions}) =>
    MaterialApp(
      home: Scaffold(
        body: ViewStateView<List<String>>(
          state: state,
          now: () => _now,
          actions: actions ?? const ViewStateActions(),
          builder: (_, rows) =>
              Column(children: [for (final r in rows) Text(r)]),
        ),
      ),
    );

void main() {
  group('FR-005 view-state model', () {
    test('every model state has a distinct stable kind', () {
      final states = <ViewState<int>>[
        const NotRequested(),
        const Loading(),
        Current(1, scope: 's', confirmedAt: _now),
        const Empty(cause: 'none'),
        const LoadFailed(),
        StaleOffline(1, lastConfirmedAt: _now),
        const LocalDraft(1),
        PendingIntent(intentId: 'i', queuedAt: _now),
        const Committed(1),
        const Conflicted(),
        const Rejected(reason: 'r'),
        const Indeterminate(),
        const Reconciling(),
        const RetainedForManualRecovery(),
      ];
      expect(states.map((s) => s.kind).toSet().length, states.length);
    });

    test('a failed provider read is LoadFailed, never Empty', () {
      final state = viewStateFromAsync<List<String>>(
        AsyncError<List<String>>(StateError('500'), StackTrace.empty),
        scope: 'Classes',
        isEmpty: (rows) => rows.isEmpty,
        emptyCause: 'No records yet',
      );
      expect(state, isA<LoadFailed<List<String>>>());
    });

    test('only a server-committed state presents as saved', () {
      expect(const Committed<int>(1).presentsAsSaved, isTrue);
      expect(
        PendingIntent<int>(intentId: 'i', queuedAt: _now).presentsAsSaved,
        isFalse,
      );
      expect(const LocalDraft<int>(1).presentsAsSaved, isFalse);
    });

    test('conflict, indeterminate and pending survive a reload', () {
      expect(const Conflicted<int>().survivesReload, isTrue);
      expect(const Indeterminate<int>().survivesReload, isTrue);
      expect(const RetainedForManualRecovery<int>().survivesReload, isTrue);
      expect(
        PendingIntent<int>(intentId: 'i', queuedAt: _now).survivesReload,
        isTrue,
      );
      expect(
        Current<int>(1, scope: '', confirmedAt: _now).survivesReload,
        isFalse,
      );
    });

    testWidgets('load failure renders error with retry, not empty',
        (tester) async {
      var retried = 0;
      await tester.pumpWidget(
        _host(
          const LoadFailed(),
          actions: ViewStateActions(onRetry: () => retried++),
        ),
      );
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(find.text(ViewStateCopy.loadFailed), findsOneWidget);
      expect(find.text('No records yet'), findsNothing);
      await tester.tap(find.widgetWithText(FilledButton, ViewStateCopy.retry));
      expect(retried, 1);
    });

    testWidgets('pending shows device-only text and age, no success tick',
        (tester) async {
      await tester.pumpWidget(
        _host(
          PendingIntent(
            intentId: 'i-1',
            queuedAt: _now.subtract(const Duration(minutes: 5)),
          ),
        ),
      );
      expect(find.text(ViewStateCopy.pending), findsOneWidget);
      expect(find.text('Queued 5m ago'), findsOneWidget);
      expect(find.byIcon(Icons.check), findsNothing);
      expect(find.byIcon(Icons.check_circle), findsNothing);
      expect(find.byIcon(Icons.check_circle_outline), findsNothing);
      expect(find.text(ViewStateCopy.saved), findsNothing);
    });

    testWidgets('indeterminate offers status check and no repeat',
        (tester) async {
      await tester.pumpWidget(
        _host(
          const Indeterminate(),
          actions: ViewStateActions(onReconcile: () {}, onRetry: () {}),
        ),
      );
      expect(find.text(ViewStateCopy.reconcile), findsOneWidget);
      expect(find.text(ViewStateCopy.retry), findsNothing);
    });

    testWidgets('state is exposed through Semantics text', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_host(const Conflicted()));
      expect(
        find.bySemanticsLabel(RegExp('Status: conflicted')),
        findsOneWidget,
      );
      handle.dispose();
    });
  });
}
