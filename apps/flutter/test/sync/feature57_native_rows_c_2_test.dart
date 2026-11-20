import 'package:brightpath/features/sync_conflicts/data/sync_conflict_api.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_models.dart';
import 'package:brightpath/features/sync_conflicts/data/sync_conflict_resolver.dart';
import 'package:brightpath/features/sync_repair/sync_repair_policy.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../features/timetable/current_view_fakes.dart';

void main() {
  test(
    'BP-OFFLINE-CONFLICT-001 FR-021 NOT_PROVEN (server concurrent resolution and roster replay are not native authority)',
    () async {
      // Only the HTTP boundary answers are simulated. The real API adapter
      // and resolver must retain evidence and report stale authority/version.
      final http = CurrentViewApi([]);
      final statuses = [403, 409, 200];
      final sent = <Map<String, Object?>>[];
      http.dio.interceptors.insert(
        0,
        InterceptorsWrapper(
          onRequest: (options, handler) {
            sent.add(Map<String, Object?>.from(options.data as Map));
            final status = statuses.removeAt(0);
            final response = Response<Object?>(
              requestOptions: options,
              statusCode: status,
              data: {'published': false},
            );
            if (status != 200) {
              handler.reject(
                DioException(
                  requestOptions: options,
                  response: response,
                  type: DioExceptionType.badResponse,
                ),
              );
            } else {
              handler.resolve(response);
            }
          },
        ),
      );
      addTearDown(() => http.dio.close());
      final view = SyncConflictView.tryParse({
        'conflict_id': 'conflict',
        'conflict_class': 'NONCOMMUTATIVE_EDIT',
        'authored_version': {'score': 71, 'status': 'draft'},
        'server_version': {'score': 64, 'status': 'draft'},
        'state': 'OPEN',
        'resolution_version': 3,
        'resolutions': <Object?>[],
      })!;
      final resolver = SyncConflictResolver(
        SyncConflictApi(http),
        const SyncRepairPolicy(resolveConflicts: true),
      );
      for (final outcome in [
        SyncConflictResolveOutcome.forbidden,
        SyncConflictResolveOutcome.stale,
        SyncConflictResolveOutcome.resolved,
      ]) {
        expect(
          await resolver.resolve(view, SyncConflictAction.applyAuthored),
          outcome,
        );
        expect(resolver.pending, isNull);
        expect(view.authoredVersion, {'score': 71, 'status': 'draft'});
        expect(view.serverVersion, {'score': 64, 'status': 'draft'});
      }
      expect(sent, hasLength(3));
      expect(sent.map((body) => body['intent_id']).toSet(), hasLength(3));
      for (final body in sent) {
        expect(body['resolution_version'], 3);
        expect(body['action'], 'APPLY_AUTHORED');
        expect(body.containsKey('published'), isFalse);
        expect(body.containsKey('table'), isFalse);
      }
    },
  );
}
