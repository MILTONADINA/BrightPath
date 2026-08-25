import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/features/security/screens/incident_save_service.dart';

const _body = <String, dynamic>{
  'id': '018f7777-7777-4777-8777-777777777777',
  'incident_type': 'Theft',
  'severity': 'high',
  'title': 'Stolen bike',
  'description': 'Bike missing from the rack',
  'location': 'Parking Lot',
  'occurred_at': '2026-08-10T09:15:00.000Z',
};

void main() {
  late List<Map<String, dynamic>> creates;
  late List<SyncOperation> queued;

  IncidentSaveService service({
    bool online = true,
    Object? createError,
    Object? queueError,
  }) =>
      IncidentSaveService.withDeps(
        create: (body) async {
          creates.add(body);
          if (createError != null) throw createError;
        },
        isOnline: () => online,
        enqueue: (operation) async {
          if (queueError != null) throw queueError;
          queued.add(operation);
        },
        complete: (operationId) async {
          queued.removeWhere((operation) => operation.id == operationId);
        },
        commit: (operationId) async {
          final index =
              queued.indexWhere((operation) => operation.id == operationId);
          if (index >= 0) {
            queued[index] =
                queued[index].copyWith(status: SyncStatus.committed);
          }
        },
        owner: () => SyncOwnerScope.require(
          tenantId: 'tenant-1',
          userId: 'guard-1',
        ),
      );

  setUp(() {
    creates = [];
    queued = [];
  });

  test('offline report queues one owner-scoped, replayable incident', () async {
    final result = await service(online: false).save(_body);

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(creates, isEmpty);
    expect(queued, hasLength(1));
    final operation = queued.single;
    expect(operation.table, 'messages');
    expect(operation.type, SyncOperationType.create);
    expect(operation.tenantId, 'tenant-1');
    expect(operation.userId, 'guard-1');
    expect(operation.entityId, 'security_incident:${_body['id']}');
    expect(
      operation.data[offlineActionKey],
      createSecurityIncidentOfflineAction,
    );
    expect(operation.data['occurred_at'], '2026-08-10T09:15:00.000Z');
    expect(operation.data.containsKey('tenant_id'), isFalse);
    expect(operation.data.containsKey('officer_id'), isFalse);
  });

  test(
      '[R101 poison regression] a 256-character incident title is rejected '
      'before network or durable queue', () async {
    final body = Map<String, dynamic>.from(_body)
      ..['title'] = 'oversized-title:'.padRight(256, 'x');

    final result = await service(online: false).save(body);

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, 'Title: Maximum 255 characters');
    expect(creates, isEmpty);
    expect(queued, isEmpty);
  });

  test('every incident text field accepts its exact backend boundary',
      () async {
    final cases = <(String, String)>[
      ('incident_type', 'type-boundary:'.padRight(255, 't')),
      ('title', 'title-boundary:'.padRight(255, 'i')),
      ('description', 'description-boundary:'.padRight(5000, 'd')),
      ('location', 'location-boundary:'.padRight(255, 'l')),
      ('action_taken', 'action-boundary:'.padRight(2000, 'a')),
    ];
    expect(cases, hasLength(5));

    for (final (field, exactValue) in cases) {
      final body = Map<String, dynamic>.from(_body)..[field] = exactValue;
      final result = await service(online: false).save(body);

      expect(result.success, isTrue, reason: '$field must remain accepted');
      expect(result.savedOffline, isTrue, reason: field);
      expect(creates, isEmpty, reason: field);
      expect(queued, hasLength(1), reason: field);
      expect(queued.single.data[field], exactValue, reason: field);
      queued.clear();
    }
  });

  test('all over-limit incident text is rejected before enqueue', () async {
    final cases = <(String, int, String)>[
      ('incident_type', 256, 'Incident type'),
      ('title', 256, 'Title'),
      ('description', 5001, 'Description'),
      ('location', 256, 'Location'),
      ('action_taken', 2001, 'Action taken'),
    ];
    expect(cases, hasLength(5));

    for (final (field, length, label) in cases) {
      final tagged = '$field-over:'.padRight(length, 'x');
      final result = await service(online: false).save(
        Map<String, dynamic>.from(_body)..[field] = tagged,
      );

      expect(result.success, isFalse, reason: field);
      expect(result.errorMessage, startsWith('$label: Maximum '));
      expect(creates, isEmpty, reason: field);
      expect(queued, isEmpty, reason: field);
    }
  });

  test('connectivity loss queues the exact stable id sent online', () async {
    final error = DioException(
      requestOptions: RequestOptions(path: '/security-ops/incidents'),
      type: DioExceptionType.connectionError,
    );

    final result = await service(createError: error).save(_body);

    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(creates.single['id'], _body['id']);
    expect(queued.single.data['id'], creates.single['id']);
    expect(queued.single.data['occurred_at'], creates.single['occurred_at']);
  });

  test('HTTP rejection is surfaced and never becomes a poison queue op',
      () async {
    final options = RequestOptions(path: '/security-ops/incidents');
    final error = DioException(
      requestOptions: options,
      type: DioExceptionType.badResponse,
      response: Response<void>(requestOptions: options, statusCode: 400),
    );

    final result = await service(createError: error).save(_body);

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(queued, isEmpty);
  });

  test('queue failure is visible and never reported as an offline save',
      () async {
    final result = await service(
      online: false,
      queueError: StateError('queue full'),
    ).save(_body);

    expect(result.success, isFalse);
    expect(result.savedOffline, isFalse);
    expect(result.errorMessage, 'queue full');
    expect(queued, isEmpty);
  });

  test('a durable outbox failure prevents the first online network effect',
      () async {
    final result = await service(
      queueError: StateError('outbox unavailable'),
    ).save(_body);

    expect(result.success, isFalse);
    expect(result.errorMessage, 'outbox unavailable');
    expect(creates, isEmpty);
    expect(queued, isEmpty);
  });

  test(
      'online success retains a committed handoff until the read model sees it',
      () async {
    final result = await service().save(_body);

    expect(result.success, isTrue);
    expect(result.savedOffline, isFalse);
    expect(creates, [_body]);
    expect(queued, hasLength(1));
    expect(queued.single.status, SyncStatus.committed);
  });
}
