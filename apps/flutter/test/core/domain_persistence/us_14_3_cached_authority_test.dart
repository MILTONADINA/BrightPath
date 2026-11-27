// US-14.3 (feature 14) FR-002: scenario BP-BLUEPRINT-0030-AC-001.
// Cached authorization or settlement state changed offline is ignored as
// authority on reconnect; NestJS state wins; legitimate intent is preserved.

import 'package:brightpath/core/domain_persistence/cached_authority.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const tampered = AuthoritySnapshot(
    roles: {'principal'},
    capabilities: {'finance.payment.approve'},
    settlementState: 'SETTLED',
  );
  const server = AuthoritySnapshot(
    roles: {'teacher'},
    capabilities: {'attendance.mark'},
    settlementState: 'PENDING',
  );
  const intents = [
    PendingIntent(
      intentId: 'i-1',
      operation: 'attendance.mark',
      payload: {'a': 1},
    ),
    PendingIntent(
      intentId: 'i-2',
      operation: 'finance.payment.record',
      payload: {'b': 2},
    ),
  ];

  test('the path is disabled in the first (online-only) profile', () async {
    expect(cachedAuthorityRevalidationEnabled, isFalse);
    var fetched = false;
    final result = await const CachedAuthorityReconciler().onReconnect(
      cached: tampered,
      fetchServerAuthority: () async {
        fetched = true;
        return server;
      },
      pendingIntents: intents,
    );
    expect(result.outcome, ReconnectOutcome.disabled);
    expect(fetched, isFalse);
    expect(result.authority.isEmpty, isTrue);
    expect(result.requiresServerRevalidation, isFalse);
  });

  group('BP-BLUEPRINT-0030-AC-001 when enabled', () {
    const reconciler = CachedAuthorityReconciler(enabled: true);

    test('server state wins over a cached role and settlement flag', () async {
      final result = await reconciler.onReconnect(
        cached: tampered,
        fetchServerAuthority: () async => server,
        pendingIntents: intents,
      );
      expect(result.outcome, ReconnectOutcome.serverStateApplied);
      expect(result.discardedCachedAuthority, isTrue);
      expect(result.authority.roles, {'teacher'});
      expect(result.authority.capabilities, {'attendance.mark'});
      expect(result.authority.settlementState, 'PENDING');
    });

    test(
      'pending intents are preserved unchanged for server revalidation',
      () async {
        final result = await reconciler.onReconnect(
          cached: tampered,
          fetchServerAuthority: () async => server,
          pendingIntents: intents,
        );
        expect(result.requiresServerRevalidation, isTrue);
        expect(result.intentsForRevalidation.map((i) => i.intentId), [
          'i-1',
          'i-2',
        ]);
        expect(identical(result.intentsForRevalidation[1], intents[1]), isTrue);
        expect(
          () => result.intentsForRevalidation.add(intents[0]),
          throwsUnsupportedError,
        );
      },
    );

    test(
      'a failed refetch yields no authority, never the cached copy',
      () async {
        final result = await reconciler.onReconnect(
          cached: tampered,
          fetchServerAuthority: () async => throw Exception('offline'),
          pendingIntents: intents,
        );
        expect(result.outcome, ReconnectOutcome.serverUnavailable);
        expect(result.authority.isEmpty, isTrue);
        expect(result.intentsForRevalidation, hasLength(2));
      },
    );

    test(
      'mutating the server snapshot source later does not leak in',
      () async {
        final roles = {'teacher'};
        final result = await reconciler.onReconnect<Object>(
          cached: null,
          fetchServerAuthority: () async => AuthoritySnapshot(roles: roles),
          pendingIntents: const [],
        );
        roles.add('owner');
        expect(result.authority.roles, {'teacher'});
        expect(result.discardedCachedAuthority, isFalse);
      },
    );
  });
}
