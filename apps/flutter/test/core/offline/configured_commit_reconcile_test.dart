// NATIVE_APP_ARCHITECTURE §7 / feature 31: an indeterminate configured-session
// commit is reconciled ONLY by the generated committed-effect read, never by a
// resend. Generic retry skips the hold, so this is its one resolution path.
import 'package:brightpath/core/offline/configured_commit_reconcile.dart';
import 'package:brightpath/core/offline/configured_commit_replay.dart';
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_failure.dart';
import 'package:brightpath/features/offline_attention/configured_commit_status.dart';
import 'package:brightpath/features/offline_attention/intent_status_resolver.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart' show InMemorySyncQueueLock;

const _tenant = '11111111-1111-4111-8111-111111111111';
const _teacher = '44444444-4444-4444-8444-444444444444';
const _policy = '55555555-5555-4555-8555-555555555555';
const _session = '77777777-7777-4777-8777-777777777777';
const _intent = '66666666-6666-4666-8666-666666666666';
const _other = '22222222-2222-4222-8222-222222222222';
const _a = '88888888-8888-4888-8888-888888888888';

SyncOperation _op() => attendanceConfiguredCommitOperation(
      sessionId: _session,
      intentId: _intent,
      baseRosterVersion: 3,
      policyVersionId: _policy,
      marks: const {_a: 'PRESENT'},
      tenantId: _tenant,
      userId: _teacher,
    );

CommittedSessionViewDto _view(String intentId) =>
    standardSerializers.deserializeWith(CommittedSessionViewDto.serializer, {
      'pagination': 'LIVE_KEYSET',
      'commit_id': '33333333-3333-4333-8333-333333333333',
      'session_id': _session,
      'intent_id': intentId,
      'effect_id': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'base_roster_version': 3,
      'policy_version_id': _policy,
      'entry_count': 1,
      'status': 'committed',
      'committed_at': '2026-11-22T08:00:00.000Z',
      'committed_by': {
        'person_id': 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        'display_name': 'Amina Otieno',
      },
      'marks': {
        'pagination': 'LIVE_KEYSET',
        'paging_mode': 'LIVE_KEYSET',
        'data': <Object?>[],
        'meta': {'limit': 1, 'hasMore': false},
      },
    })!;

/// Read-only port: any commit call fails the test.
class _ReadOnlyPort implements ConfiguredCommitPort {
  _ReadOnlyPort(this.answer);
  final CommittedSessionViewDto? Function() answer;
  var reads = 0;

  @override
  Future<void> commit(String sessionId, CommitConfiguredSessionDto c) =>
      throw StateError('reconciliation must never send the commit');

  @override
  Future<CommittedSessionViewDto?> readCommitted(String sessionId) async {
    expect(sessionId, _session);
    reads++;
    return answer();
  }
}

/// A queue holding the op as indeterminate, exactly as replay leaves it.
Future<SyncQueueManager> _heldQueue([SyncOperation? op]) async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final held = op ?? _op();
  await queue.enqueue(held);
  await handleSyncReplayError(
    queue,
    held,
    const ConfiguredCommitUnconfirmed(),
  );
  return queue;
}

void main() {
  group('indeterminate configured commit reconciliation', () {
    test('the hold is indeterminate and generic retry does not resend it',
        () async {
      final queue = await _heldQueue();
      final held = queue.all.single;
      expect(held.status, SyncStatus.failed);
      expect(held.lastError, attentionMarkerIndeterminate);
      await queue.requeueFailed(userId: _teacher, tenantId: _tenant);
      expect(queue.all.single.status, SyncStatus.failed);
    });

    test('read names this intent: committed and retired, nothing sent',
        () async {
      final queue = await _heldQueue();
      final port = _ReadOnlyPort(() => _view(_intent));
      final result = await reconcileConfiguredCommit(
        port: port,
        queue: queue,
        op: queue.all.single,
      );
      expect(result, ConfiguredCommitReconciliation.committed);
      expect(queue.all, isEmpty);
      expect(port.reads, 1);
    });

    test('read names another intent: conflict, authored marks kept', () async {
      final queue = await _heldQueue();
      final result = await reconcileConfiguredCommit(
        port: _ReadOnlyPort(() => _view(_other)),
        queue: queue,
        op: queue.all.single,
      );
      expect(result, ConfiguredCommitReconciliation.conflict);
      final kept = queue.all.single;
      expect(kept.status, SyncStatus.conflicted);
      expect(kept.lastError, configuredCommitConflict.message);
      expect(kept.data['marks'], [
        {'learner_id': _a, 'status': 'PRESENT'},
      ]);
    });

    test('not committed yet: stays indeterminate, never resent', () async {
      final queue = await _heldQueue();
      final result = await reconcileConfiguredCommit(
        port: _ReadOnlyPort(() => null),
        queue: queue,
        op: queue.all.single,
      );
      expect(result, ConfiguredCommitReconciliation.notCommitted);
      expect(queue.all.single.lastError, attentionMarkerIndeterminate);
      expect(queue.all.single.status, SyncStatus.failed);
    });

    test('a failed read leaves the hold unchanged', () async {
      final queue = await _heldQueue();
      final result = await reconcileConfiguredCommit(
        port: _ReadOnlyPort(
          () => throw DioException(
            requestOptions: RequestOptions(path: '/x'),
            type: DioExceptionType.connectionError,
          ),
        ),
        queue: queue,
        op: queue.all.single,
      );
      expect(result, ConfiguredCommitReconciliation.unavailable);
      expect(queue.all.single.lastError, attentionMarkerIndeterminate);
    });

    test('a record that is not the generated body is never read or sent',
        () async {
      final op = _op()..data['force'] = true;
      final queue = await _heldQueue(op);
      final port = _ReadOnlyPort(() => _view(_intent));
      final result = await reconcileConfiguredCommit(
        port: port,
        queue: queue,
        op: queue.all.single,
      );
      expect(result, ConfiguredCommitReconciliation.unavailable);
      expect(port.reads, 0);
      expect(queue.all, hasLength(1));
    });
  });

  group('attention "check status" for a configured commit', () {
    test('maps each reconciliation to its attention result', () async {
      final cases = <CommittedSessionViewDto? Function(), IntentStatusResult>{
        () => _view(_intent): IntentStatusResult.resolved,
        () => _view(_other): IntentStatusResult.conflict,
        () => null: IntentStatusResult.stillWaiting,
        () => throw StateError('offline'): IntentStatusResult.unavailable,
      };
      for (final entry in cases.entries) {
        final queue = await _heldQueue();
        final result = await resolveConfiguredCommitStatus(
          port: _ReadOnlyPort(entry.key),
          queue: queue,
          op: queue.all.single,
        );
        expect(result, entry.value);
      }
      expect(
        intentStatusMessage(IntentStatusResult.conflict),
        contains('Your work is kept'),
      );
    });
  });
}
