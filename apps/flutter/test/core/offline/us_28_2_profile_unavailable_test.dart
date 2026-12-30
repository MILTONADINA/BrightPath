// Feature 28 US-28.2 / FR-003 (BP-COUNTRY-PROFILE-EVIDENCE-AC-002): an
// operation outside the active school profile answers the typed unavailable
// outcome RELEASE.OPERATION.DISABLED. The client discriminates by body code,
// never by HTTP status; a queued intent keeps its id and payload, moves to the
// visible attention list without retrying, and is never shown as saved. An
// unadmitted deep link and an unknown one render the same unavailable screen.
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_unavailable_screen.dart';
import 'package:brightpath/core/offline/profile_unavailable_outcome.dart';
import 'package:brightpath/core/offline/profile_unavailable_view.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/router/app_router.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

const _title = 'This is not available for your school profile';

class _CodedErrorApiClient extends ApiClient {
  _CodedErrorApiClient(this.status, this.code)
      : super(storage: FakeSecureStorage());

  final int status;
  final String code;
  int calls = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    final request = RequestOptions(path: path);
    throw DioException(
      requestOptions: request,
      response: Response<dynamic>(
        requestOptions: request,
        statusCode: status,
        data: <String, Object?>{
          'success': false,
          'data': null,
          'error': <String, Object?>{
            'code': code,
            'message': 'This operation is not available.',
          },
        },
      ),
      type: DioExceptionType.badResponse,
    );
  }
}

class _AuthedFake extends AuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.authenticated);
}

void main() {
  group('US-28.2 failure mapping', () {
    test(
      'RELEASE.OPERATION.DISABLED moves the intent to attention, kept',
      () async {
        final api = _CodedErrorApiClient(404, releaseOperationDisabledCode);
        final queue = await makeQueue([makeOp(id: 'intent-1')]);

        await SyncService(
                enabledLegacyOperations: kTestEnabledLegacyReplays,
                api: api,
                queue: queue,)
            .processQueue();

        expect(api.calls, 1);
        expect(queue.pendingCount, 0);
        expect(queue.failedCount, 1);
        final op = queue.all.single;
        expect(op.id, 'intent-1');
        expect(op.data, {'id': 'entity-intent-1', 'key': 'value'});
        expect(op.lastError, profileUnavailableQueueMarker);
        expect(isProfileUnavailableOperation(op), isTrue);
      },
    );

    test('the unavailable outcome is not retried by later drains', () async {
      final api = _CodedErrorApiClient(404, releaseOperationDisabledCode);
      final queue = await makeQueue([makeOp(id: 'intent-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();
      await service.processQueue();

      expect(api.calls, 1);
      expect(queue.failedCount, 1);
    });

    test('discriminates by body code, not by HTTP status', () async {
      final coded = _CodedErrorApiClient(503, releaseOperationDisabledCode);
      final codedQueue = await makeQueue([makeOp(id: 'intent-1')]);
      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: coded,
              queue: codedQueue,)
          .processQueue();
      expect(isProfileUnavailableOperation(codedQueue.all.single), isTrue);

      final plain404 = _CodedErrorApiClient(404, 'GRADE.RECORD.NOT_FOUND');
      final plainQueue = await makeQueue([makeOp(id: 'intent-2')]);
      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: plain404,
              queue: plainQueue,)
          .processQueue();
      final op = plainQueue.all.single;
      expect(op.lastError, isNot(profileUnavailableQueueMarker));
      expect(isProfileUnavailableOperation(op), isFalse);
    });

    test('reads the code from nested and flat envelopes only', () {
      expect(
        errorEnvelopeCode({
          'error': {'code': releaseOperationDisabledCode},
        }),
        releaseOperationDisabledCode,
      );
      expect(
        errorEnvelopeCode({'code': releaseOperationDisabledCode}),
        releaseOperationDisabledCode,
      );
      expect(errorEnvelopeCode('RELEASE.OPERATION.DISABLED'), isNull);
      expect(errorEnvelopeCode(null), isNull);
    });
  });

  group('US-28.2 profile unavailable view', () {
    Future<List<String>> pumpView(WidgetTester tester) async {
      final taps = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          home: ProfileUnavailableView(
            onContactSupport: () => taps.add('support'),
            onGoHome: () => taps.add('home'),
          ),
        ),
      );
      return taps;
    }

    testWidgets('shows the fixed copy, a support route and no profile hint', (
      tester,
    ) async {
      final taps = await pumpView(tester);

      expect(find.text(_title), findsOneWidget);
      expect(find.text('Contact your administrator'), findsOneWidget);
      expect(find.textContaining('Kenya'), findsNothing);
      expect(find.textContaining('profile_id'), findsNothing);
      expect(find.byIcon(Icons.block), findsOneWidget);

      await tester.tap(find.byKey(const Key('profile-unavailable-support')));
      await tester.tap(find.byKey(const Key('profile-unavailable-home')));
      expect(taps, ['support', 'home']);
      expect(profileUnavailableSupportRoute, '/messages/new');
    });

    testWidgets('touch targets are at least 48 dp', (tester) async {
      await pumpView(tester);
      for (final key in [
        'profile-unavailable-support',
        'profile-unavailable-home',
      ]) {
        final size = tester.getSize(find.byKey(Key(key)));
        expect(size.height, greaterThanOrEqualTo(48));
        expect(size.width, greaterThanOrEqualTo(48));
      }
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
    });

    testWidgets('every state carries a screen-reader label', (tester) async {
      final handle = tester.ensureSemantics();
      await pumpView(tester);
      expect(
        find.bySemanticsLabel(
          RegExp('^Not available for your school profile'),
        ),
        findsOneWidget,
      );
      expect(
        find.bySemanticsLabel('Contact your administrator'),
        findsOneWidget,
      );
      expect(find.bySemanticsLabel('Go to home'), findsOneWidget);
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      handle.dispose();
    });
  });

  group('US-28.2 unknown and unadmitted deep links look identical', () {
    testWidgets('an unknown route renders the unavailable view', (
      tester,
    ) async {
      final container = ProviderContainer(
        overrides: [authProvider.overrideWith(_AuthedFake.new)],
      );
      addTearDown(container.dispose);
      final router = container.read(routerProvider);
      router.go('/offline/packs/op-x');
      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.pumpAndSettle();

      // Feature 41 FR-009: the capability projection fails every route it does
      // not admit closed, before the router's unknown-route fallback runs. An
      // unadmitted deep link and an unknown one therefore render the SAME
      // typed unavailable screen (US-28.2), without naming the operation.
      List<String> shownTexts() => [
            for (final t in tester.widgetList<Text>(find.byType(Text)))
              if (t.data != null) t.data!,
          ];
      expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
      final deepLink = shownTexts();
      expect(deepLink.any((t) => t.contains('op-x')), isFalse);

      router.go('/does-not-exist');
      await tester.pumpAndSettle();
      expect(find.byType(CapabilityUnavailableScreen), findsOneWidget);
      expect(shownTexts(), deepLink);
    });
  });
}
