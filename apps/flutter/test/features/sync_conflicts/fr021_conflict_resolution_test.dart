// test/features/sync_conflicts/fr021_conflict_resolution_test.dart
//
// FR-021 (BP-OFFLINE-CONFLICT-001): a conflict is resolved only through the
// versioned resolution route under current authority; both versions are
// retained; a retry reuses the same intent; a resolution never publishes a
// grade; effects are denied by default. Written, not run.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_api.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_models.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_resolver.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';

class _FakeConflictApi implements SyncConflictApi {
  _FakeConflictApi(this.outcomes);

  final List<SyncConflictResolveOutcome> outcomes;
  final sent = <SyncConflictResolutionIntent>[];

  @override
  Future<SyncConflictView?> fetch(String conflictId) async => null;

  @override
  Future<SyncConflictResolveOutcome> resolve(
    SyncConflictResolutionIntent intent,
  ) async {
    sent.add(intent);
    return outcomes.removeAt(0);
  }
}

Map<String, Object?> _wire({String state = 'OPEN', int version = 1}) => {
      'conflict_version': 'FR-021.v1',
      'conflict_id': '0b9c5f0e-0000-4000-8000-000000000001',
      'conflict_class': 'NONCOMMUTATIVE_EDIT',
      'authored_version': {'score': 71, 'status': 'draft'},
      'server_version': {'score': 64, 'status': 'draft'},
      'state': state,
      'resolution_version': version,
      'resolutions': const [],
    };

const _allow = SyncRepairPolicy(resolveConflicts: true);

void main() {
  group('FR-021 conflict view parsing', () {
    test('keeps both authored and server versions verbatim', () {
      final view = SyncConflictView.tryParse(_wire())!;
      expect(view.authoredVersion['score'], 71);
      expect(view.serverVersion!['score'], 64);
      expect(view.isOpen, isTrue);
      expect(view.nextResolutionVersion, 1);
    });

    test('an unrecognised shape fails closed', () {
      expect(SyncConflictView.tryParse({'conflict_id': 'x'}), isNull);
      expect(SyncConflictView.tryParse(_wire(state: 'MERGED')), isNull);
      expect(SyncConflictView.tryParse(_wire(version: 0)), isNull);
    });
  });

  group('FR-021 versioned resolution', () {
    test('denied by default: no request is sent', () async {
      final api = _FakeConflictApi([]);
      final resolver = SyncConflictResolver(api, SyncRepairPolicy.denyAll);
      final outcome = await resolver.resolve(
        SyncConflictView.tryParse(_wire())!,
        SyncConflictAction.applyAuthored,
      );
      expect(outcome, SyncConflictResolveOutcome.notPermitted);
      expect(api.sent, isEmpty);
    });

    test('names the compare-and-set version and the action', () async {
      final api = _FakeConflictApi([SyncConflictResolveOutcome.resolved]);
      await SyncConflictResolver(api, _allow).resolve(
        SyncConflictView.tryParse(_wire(version: 3))!,
        SyncConflictAction.keepServer,
      );
      final body = api.sent.single.toJson();
      expect(body['resolution_version'], 3);
      expect(body['action'], 'KEEP_SERVER');
      expect(body.keys, isNot(contains('tenant_id')));
      expect(body.keys, isNot(contains('table')));
    });

    test('a timeout retry reuses the same intent and idempotency key',
        () async {
      final api = _FakeConflictApi([
        SyncConflictResolveOutcome.notRecorded,
        SyncConflictResolveOutcome.resolved,
      ]);
      final resolver = SyncConflictResolver(api, _allow);
      final view = SyncConflictView.tryParse(_wire())!;
      await resolver.resolve(view, SyncConflictAction.applyAuthored);
      await resolver.resolve(view, SyncConflictAction.applyAuthored);
      expect(api.sent[0].intentId, api.sent[1].intentId);
      expect(api.sent[0].idempotencyKey, api.sent[1].idempotencyKey);
    });

    test('a stale (409) answer clears the intent for a fresh decision',
        () async {
      final api = _FakeConflictApi([
        SyncConflictResolveOutcome.stale,
        SyncConflictResolveOutcome.resolved,
      ]);
      final resolver = SyncConflictResolver(api, _allow);
      final view = SyncConflictView.tryParse(_wire())!;
      expect(
        await resolver.resolve(view, SyncConflictAction.applyAuthored),
        SyncConflictResolveOutcome.stale,
      );
      expect(resolver.pending, isNull);
      await resolver.resolve(view, SyncConflictAction.applyAuthored);
      expect(api.sent[0].intentId, isNot(api.sent[1].intentId));
    });

    test('a resolved conflict is never re-resolved from a stale view',
        () async {
      final api = _FakeConflictApi([]);
      final outcome = await SyncConflictResolver(api, _allow).resolve(
        SyncConflictView.tryParse(_wire(state: 'RESOLVED', version: 2))!,
        SyncConflictAction.applyAuthored,
      );
      expect(outcome, SyncConflictResolveOutcome.stale);
      expect(api.sent, isEmpty);
    });

    test('stale authority (403) is reported, not retried', () async {
      final api = _FakeConflictApi([SyncConflictResolveOutcome.forbidden]);
      final resolver = SyncConflictResolver(api, _allow);
      expect(
        await resolver.resolve(
          SyncConflictView.tryParse(_wire())!,
          SyncConflictAction.applyAuthored,
        ),
        SyncConflictResolveOutcome.forbidden,
      );
      expect(api.sent, hasLength(1));
      expect(resolver.pending, isNull);
    });
  });
}
