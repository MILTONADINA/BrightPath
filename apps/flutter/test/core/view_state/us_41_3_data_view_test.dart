// US-41.3: data views show truthful local, authoritative and recovery states.
// Independent test: a 500 on a list load shows error with retry, not "No
// records yet"; a revoked session locks protected content before redirect.
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/view_state/outcome_from_code.dart';
import 'package:brightpath/core/view_state/view_state.dart';
import 'package:brightpath/core/view_state/view_state_copy.dart';
import 'package:brightpath/core/view_state/view_state_from_failure.dart';
import 'package:brightpath/core/view_state/view_state_view.dart';

const _protected = 'Protected row';

DioException _answer(int status, Object? body) {
  final req = RequestOptions(path: '/api/v1/classes');
  return DioException(
    requestOptions: req,
    type: DioExceptionType.badResponse,
    response:
        Response<Object?>(requestOptions: req, statusCode: status, data: body),
  );
}

Widget _view(ViewState<List<String>> state, ViewStateActions actions) =>
    MaterialApp(
      home: Scaffold(
        body: ViewStateView<List<String>>(
          state: state,
          actions: actions,
          builder: (_, rows) => const Text(_protected),
        ),
      ),
    );

void main() {
  group('US-41.3 data views', () {
    testWidgets('a forced 500 on a list load shows error with retry',
        (tester) async {
      final state = viewStateFromFailure<List<String>>(
        _answer(500, {'statusCode': 500, 'code': 'INTERNAL_SERVER_ERROR'}),
        kind: RequestKind.read,
      );
      await tester.pumpWidget(_view(state, ViewStateActions(onRetry: () {})));
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(find.text(ViewStateCopy.retry), findsOneWidget);
      expect(find.text('No records yet'), findsNothing);
    });

    testWidgets('a revoked session locks content and only then redirects',
        (tester) async {
      var redirected = false;
      final state = viewStateFromFailure<List<String>>(
        _answer(403, {'code': 'AUTH.AUTHORITY.REVOKED'}),
        kind: RequestKind.read,
      );
      await tester.pumpWidget(
        _view(
          state,
          ViewStateActions(onRevokedContinue: () => redirected = true),
        ),
      );
      expect(find.text(_protected), findsNothing);
      expect(find.byIcon(Icons.lock_outline), findsOneWidget);
      expect(redirected, isFalse);
      await tester.tap(find.text('Continue'));
      expect(redirected, isTrue);
    });

    testWidgets('each side state renders a different safe action',
        (tester) async {
      const codes = {
        UiOutcome.unauthorized: 'AUTH.SESSION.REQUIRED',
        UiOutcome.revoked: 'AUTH.AUTHORITY.REVOKED',
        UiOutcome.disabled: 'RELEASE.OPERATION.DISABLED',
        UiOutcome.unsupportedVersion: 'CLIENT.VERSION.UNSUPPORTED',
        UiOutcome.providerDegraded: 'PROVIDER.SERVICE.DEGRADED',
      };
      final rendered = <String>{};
      for (final entry in codes.entries) {
        final state = viewStateFromFailure<List<String>>(
          _answer(503, {'code': entry.value}),
          kind: RequestKind.read,
        );
        expect((state as SideState).outcome, entry.key);
        await tester.pumpWidget(
          _view(
            state,
            ViewStateActions(
              onSignIn: () {},
              onRevokedContinue: () {},
              onUpdate: () {},
              onReconcile: () {},
              onRetry: () {},
            ),
          ),
        );
        expect(find.text(_protected), findsNothing);
        expect(
          find.text(ViewStateCopy.retry),
          findsNothing,
          reason: 'no dangerous repeat for ${entry.key}',
        );
        final (message, _) = ViewStateCopy.side(entry.key);
        expect(find.text(message), findsOneWidget);
        rendered.add(message);
      }
      expect(rendered.length, codes.length);
    });

    testWidgets('disabled explains without any action button', (tester) async {
      await tester.pumpWidget(
        _view(
          const SideState(
            UiOutcome.disabled,
            code: 'RELEASE.OPERATION.DISABLED',
          ),
          ViewStateActions(onRetry: () {}, onReconcile: () {}),
        ),
      );
      expect(find.byType(FilledButton), findsNothing);
    });

    testWidgets('stale offline data names its last confirmed time',
        (tester) async {
      final now = DateTime.utc(2026, 11, 12, 12);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ViewStateView<List<String>>(
              state: StaleOffline(
                const ['a'],
                lastConfirmedAt: now.subtract(const Duration(hours: 2)),
              ),
              now: () => now,
              builder: (_, __) => const Text('rows'),
            ),
          ),
        ),
      );
      expect(find.text('Offline. Last confirmed 2h ago'), findsOneWidget);
      expect(find.text('rows'), findsOneWidget);
    });
  });
}
