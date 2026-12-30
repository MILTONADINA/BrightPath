import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/offline/error_preserves_work.dart';
import 'package:brightpath/core/offline/lost_response_identity.dart';
import 'package:brightpath/core/offline/native_side_states.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_dio_failure_helper.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/offline_attention/intent_status_resolver.dart';
import 'package:brightpath/features/offline_attention/offline_attention_provider.dart';
import 'package:brightpath/features/offline_attention/side_state_host_screen.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'attention_test_helpers.dart';

const req = 'BP-ERROR-CONTRACT-001';

ErrorOutcome decode(
  int status,
  Object? body, {
  String type = 'application/json',
}) =>
    decodeErrorResponse(status: status, contentType: type, body: body);

Map<String, Object?> wire(
  String code,
  String transition, {
  Map<String, Object?> details = const {},
}) =>
    envelope(code, transition, details: details);

/// Registry rows as the server emits them (code, status, transition).
const registered = <List<Object>>[
  ['VALIDATION.FAILED', 400, 'show_field_errors'],
  ['AUTH.SESSION.EXPIRED', 401, 'sign_in_again'],
  ['AUTH.ACCESS.REVOKED', 403, 'access_removed'],
  ['RESOURCE.NOT_FOUND', 404, 'unavailable'],
  ['SYNC.CONFLICT', 409, 'review_conflict'],
  ['SYNC.QUEUE_FULL', 429, 'retry_later'],
  ['APP.VERSION.UNSUPPORTED', 426, 'update_app'],
  ['RELEASE.OPERATION.DISABLED', 404, 'not_available_for_school'],
  ['PROVIDER.SERVICE.DEGRADED', 503, 'provider_wait_and_check_status'],
  ['IDEMPOTENCY.OUTCOME.INDETERMINATE', 409, 'check_result'],
  ['INTERNAL.ERROR', 500, 'retry_later'],
];

void main() {
  test(
      '$req FR-001: the client reads the registry transition from the envelope and keeps no second table',
      () {
    // The same code with a different server transition decodes differently:
    // the binding comes from the generated envelope, not a Dart code table.
    final a = decode(409, wire('SYNC.CONFLICT', 'review_conflict'));
    final b = decode(409, wire('SYNC.CONFLICT', 'retry_later'));
    expect(a.transition, ClientTransition.reviewConflict);
    expect(b.transition, ClientTransition.retryLater);
    // Every server transition value decodes; the vocabulary is closed.
    for (final t in registered.map((r) => r[2] as String)) {
      expect(decode(400, wire('X.Y', t)).kind, ErrorOutcomeKind.registered);
    }
    expect(ClientTransition.values, hasLength(10));
    expect(
      decode(400, wire('X.Y', 'invented')).kind,
      ErrorOutcomeKind.unknownCode,
    );
  });

  test(
      '$req FR-002: message key, retryability, code and status survive decoding per registry row',
      () {
    final body =
        wire('SYNC.QUEUE_FULL', 'retry_later', details: {'retry_after': 7});
    (body['error']! as Map<String, Object?>)['retryable'] = true;
    final outcome = decode(429, body);
    expect(outcome.status, 429);
    expect(outcome.code, 'SYNC.QUEUE_FULL');
    expect(outcome.messageKey, 'error.sync.queue_full');
    expect(outcome.retryable, isTrue);
    expect(outcome.details['retry_after'], 7);
    expect(
      decode(409, wire('SYNC.CONFLICT', 'review_conflict')).retryable,
      isFalse,
    );
  });

  test(
      '$req FR-003: a failure decodes by its own error schema and the summary leaks no body, stack or token',
      () {
    final body = wire('INTERNAL.ERROR', 'retry_later');
    (body['error']! as Map<String, Object?>)['message'] =
        'boom sk_live_abcdefgh at app.ts:1:1';
    final outcome = decode(500, body);
    expect(outcome.safeSummary, 'error:registered:INTERNAL.ERROR ref:corr-1');
    expect(outcome.safeSummary, isNot(contains('sk_live')));
    expect(outcome.safeSummary, isNot(contains('app.ts')));
    // A success-shaped body is not a failure envelope.
    expect(
      decode(200, {
        'success': true,
        'data': {'id': 'x'},
      }).kind,
      ErrorOutcomeKind.malformed,
    );
  });

  test(
      '$req FR-004: validation, 401, 404, 409, 429, 426, disabled, 503 and 500 keep distinct status and code',
      () {
    final outcomes = [
      for (final r in registered)
        decode(r[1] as int, wire(r[0] as String, r[2] as String)),
    ];
    expect(outcomes.map((o) => o.code).toSet(), hasLength(registered.length));
    for (var i = 0; i < registered.length; i++) {
      expect(outcomes[i].status, registered[i][1]);
      expect(outcomes[i].kind, ErrorOutcomeKind.registered);
    }
    expect(
      outcomes.map((o) => o.transition).toSet().length,
      greaterThanOrEqualTo(9),
    );
  });

  test(
      '$req FR-005: unknown code, version, proxy HTML, malformed, oversized, timeout and lost response become typed outcomes with details kept',
      () {
    final unknown =
        decode(418, wire('BRAND.NEW', 'brand_new', details: {'a': 1}));
    expect(unknown.kind, ErrorOutcomeKind.unknownCode);
    expect(unknown.transition, ClientTransition.unavailable);
    expect(unknown.details, {'a': 1});
    expect(unknown.correlationId, 'corr-1');
    final v9 = decode(
      409,
      (wire('SYNC.CONFLICT', 'review_conflict')
        ..['error'] = {
          ...(wire('SYNC.CONFLICT', 'review_conflict')['error']!
              as Map<String, Object?>),
          'envelope_version': 9,
        }),
    );
    expect(v9.kind, ErrorOutcomeKind.unsupportedEnvelopeVersion);
    expect(
      decode(200, '<html>Sign in to Wi-Fi</html>', type: 'text/html').kind,
      ErrorOutcomeKind.nonJson,
    );
    expect(decode(502, '{"err').kind, ErrorOutcomeKind.malformed);
    expect(
      decode(500, 'x' * (maxErrorBodyBytes + 1), type: 'text/plain').kind,
      ErrorOutcomeKind.oversized,
    );
    final options = RequestOptions(path: '/sync');
    expect(
      decodeDioFailure(
        DioException(
          requestOptions: options,
          type: DioExceptionType.connectionTimeout,
        ),
      ).kind,
      ErrorOutcomeKind.timeout,
    );
    final lost = decodeDioFailure(
      DioException(
        requestOptions: options,
        type: DioExceptionType.receiveTimeout,
      ),
    );
    expect(lost.kind, ErrorOutcomeKind.lostResponse);
    expect(lost.transition, ClientTransition.checkResult);
  });

  test(
      '$req FR-006: 409, 401, timeout and exhausted retries keep every intent with preserved work and never succeed',
      () async {
    final queue = await attentionQueue([
      attentionOp(id: 'a409', timestamp: 1),
      attentionOp(id: 'a401', timestamp: 2),
      attentionOp(id: 'atimeout', timestamp: 3),
      attentionOp(id: 'aexhaust', timestamp: 4),
    ]);
    SyncOperation op(String id) => queue.all.firstWhere((o) => o.id == id);
    await handleSyncDioFailure(
      queue,
      op('a409'),
      httpFailure(409, wire('SYNC.CONFLICT', 'review_conflict')),
    );
    await handleSyncDioFailure(
      queue,
      op('a401'),
      httpFailure(401, wire('AUTH.SESSION.EXPIRED', 'sign_in_again')),
    );
    await handleSyncDioFailure(queue, op('atimeout'), timeoutFailure());
    for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
      await handleSyncDioFailure(
        queue,
        op('aexhaust'),
        httpFailure(500, const {'unexpected': true}),
      );
    }
    expect(queue.all, hasLength(4));
    expect(op('aexhaust').status, SyncStatus.failed);
    final snapshot = buildAttentionSnapshot(queue.all, scopeKnown: false);
    expect({
      for (final i in snapshot.items) i.operationId: i.nextAction,
    }, {
      'a409': AttentionNextAction.reviewConflict,
      'a401': AttentionNextAction.signInAgain,
      'atimeout': AttentionNextAction.retryLater,
      'aexhaust': AttentionNextAction.retryNow,
    });
    for (final i in snapshot.items) {
      expect(i.preservedWork['notes'], 'kept');
      expect(i.savedOnServer, isFalse);
    }
  });

  testWidgets(
      '$req FR-007: unauthorized, revoked, disabled, unsupported and degraded render five screens with five actions',
      (tester) async {
    final titles = <String>{};
    final actions = <SideStateAction>{};
    for (final state in NativeSideState.values) {
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: SideStateHostScreen(
              state: state,
              runAction: (_, __, ___) async {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.byKey(ValueKey('side-state-screen-${state.name}')),
        findsOneWidget,
      );
      titles.add(sideStateSpecs[state]!.title);
      actions.add(sideStateSpecs[state]!.action);
    }
    expect(titles, hasLength(5));
    expect(actions, hasLength(5));
    const facts = PresentedConnectionFacts(
      interfaceOnline: true,
      backendAnswered: false,
      pushReceived: true,
      authenticatedReadConfirmed: false,
      providerAccepted: true,
      settlementConfirmed: false,
    );
    expect(
      [facts.backendReachable, facts.read, facts.settled],
      [false, false, false],
    );
  });

  test(
      '$req FR-008: validation keeps entered work, pre-auth copy is account-blind and an unknown outcome never offers a retry',
      () {
    final validation = decode(
      400,
      wire(
        'VALIDATION.FAILED',
        'show_field_errors',
        details: {
          'fields': ['email', '<script>'],
        },
      ),
    );
    final work = PreservedFormWork({'email': 'a@school.test', 'name': 'Ada'})
      ..applyFailure(validation, preAuth: false);
    expect(work.fieldErrors.keys, ['email']);
    expect(work.entered, {'email': 'a@school.test', 'name': 'Ada'});
    ErrorOutcome failing(String code, ClientTransition t) => ErrorOutcome(
          kind: ErrorOutcomeKind.registered,
          transition: t,
          code: code,
        );
    final known = PreservedFormWork({'email': 'a@school.test'})
      ..applyFailure(
        failing('AUTH.INVALID_CREDENTIALS', ClientTransition.signInAgain),
        preAuth: true,
      );
    final unknown = PreservedFormWork({'email': 'a@school.test'})
      ..applyFailure(
        failing('AUTH.USER_NOT_FOUND', ClientTransition.showFieldErrors),
        preAuth: true,
      );
    expect(known.fieldErrors, unknown.fieldErrors);
    final lost = decodeDioFailure(
      DioException(
        requestOptions: RequestOptions(path: '/pay'),
        type: DioExceptionType.receiveTimeout,
      ),
    );
    expect(isUnknownProviderOutcome(lost), isTrue);
    expect(actionsForUnknownProviderOutcome(), [
      UnknownOutcomeAction.checkResult,
      UnknownOutcomeAction.contactSupport,
    ]);
  });

  test(
      '$req FR-009: a lost response keeps one intent, effect and reconciliation identity and prohibits a new key',
      () {
    const identity =
        IntentIdentity(intentId: 'intent-9', idempotencyKey: 'intent-9');
    const lost = ErrorOutcome(
      kind: ErrorOutcomeKind.lostResponse,
      transition: ClientTransition.checkResult,
    );
    final plan =
        retryPlanAfterLostResponse(identity, lost, providerBacked: true);
    expect(plan.mode, LostResponseRetryMode.readStatus);
    expect(plan.mintsNewRequestKey, isFalse);
    final resolved =
        identity.withServerStatus(effectIds: ['e1'], reconciliationId: 'r1');
    expect(resolved.intentId, identity.intentId);
    expect(
      () => resolved
          .withServerStatus(effectIds: const [], reconciliationId: 'other'),
      throwsStateError,
    );
    expect(() => assertNoNewRequestKey(identity, 'fresh'), throwsStateError);
    assertNoNewRequestKey(identity, identity.idempotencyKey);
  });

  test(
      '$req US-25.1: every registered class decodes in Dart to its registry outcome and no decoded failure deletes an intent',
      () {
    for (final r in registered) {
      final outcome = decode(
        r[1] as int,
        wire(r[0] as String, r[2] as String, details: {'retry_after': 3}),
      );
      expect(outcome.kind, ErrorOutcomeKind.registered, reason: r[0] as String);
      expect(outcome.code, r[0]);
      expect(outcome.details['retry_after'], 3);
      expect(outcome.authorizesIntentDeletion, isFalse);
    }
    // Out-of-scope and missing ids arrive as the identical envelope.
    final outOfScope = decode(404, wire('RESOURCE.NOT_FOUND', 'unavailable'));
    final missing = decode(404, wire('RESOURCE.NOT_FOUND', 'unavailable'));
    expect(outOfScope.safeSummary, missing.safeSummary);
  });

  testWidgets(
      '$req US-25.2: the attention list keeps unresolved work after an error and offers no deletion',
      (tester) async {
    final queue = await attentionQueue([
      attentionOp(id: 'a409', status: SyncStatus.conflicted, timestamp: 1),
      attentionOp(id: 'a401', lastError: attentionMarkerAuth, timestamp: 2),
    ]);
    await tester.pumpWidget(attentionApp(queue));
    await tester.pumpAndSettle();
    expect(
      find.byKey(const ValueKey('attention-action-reviewConflict-a409')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('attention-action-signInAgain-a401')),
      findsOneWidget,
    );
    expect(find.textContaining('Delete'), findsNothing);
    expect(queue.all, hasLength(2));
  });

  testWidgets(
      '$req US-25.3: each backend answer drives its own side-state screen and labels queued work as not saved',
      (tester) async {
    const transitions = {
      'sign_in_again': NativeSideState.unauthorized,
      'access_removed': NativeSideState.revoked,
      'not_available_for_school': NativeSideState.profileDisabled,
      'update_app': NativeSideState.unsupportedAppVersion,
      'provider_wait_and_check_status': NativeSideState.providerDegraded,
    };
    final titles = <String>{};
    for (final e in transitions.entries) {
      final state = sideStateFor(decode(403, wire('X.Y', e.key)));
      expect(state, e.value);
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: SideStateHostScreen(
              state: state!,
              runAction: (_, __, ___) async {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      titles.add(sideStateSpecs[state]!.title);
      expect(
        find.textContaining('not yet saved on the server'),
        findsOneWidget,
      );
    }
    expect(titles, hasLength(5));
  });

  test(
      '$req US-25.4: provider success with a lost response resolves by status read on the same identity without a new key',
      () async {
    final store = IntentIdentityStore(storage: FakeSecureStorage());
    IntentIdentityStore.instance = store;
    final queue =
        await attentionQueue([attentionOp(id: 'lost-1', table: 'grades')]);
    final lost = httpFailure(
      409,
      wire('IDEMPOTENCY.OUTCOME.INDETERMINATE', 'check_result'),
    );
    await handleSyncDioFailure(queue, queue.all.single, lost);
    await handleSyncDioFailure(queue, queue.all.single, lost);
    final before = await store.read('lost-1');
    Map<String, Object?> status(String state) => {
          'intent_id': 'lost-1',
          'state': state,
          'effect_ids': ['effect-a'],
          'reconciliation_id': 'rec-1',
        };
    final waiting = await resolveIntentByStatusRead(
      get: (_, __) async => status('received'),
      queue: queue,
      op: queue.all.single,
      organizationId: 'org-1',
    );
    expect(waiting, IntentStatusResult.stillWaiting);
    final mid = await store.read('lost-1');
    expect(mid!.idempotencyKey, before!.idempotencyKey);
    expect(mid.effectIds, ['effect-a']);
    final resolved = await resolveIntentByStatusRead(
      get: (_, __) async => status('committed'),
      queue: queue,
      op: queue.all.single,
      organizationId: 'org-1',
    );
    expect(resolved, IntentStatusResult.resolved);
    expect(queue.all.where((o) => o.status != SyncStatus.committed), isEmpty);
  });
}
