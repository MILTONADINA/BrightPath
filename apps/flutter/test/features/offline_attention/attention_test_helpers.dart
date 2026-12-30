import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/unified_attention/unified_offline_counts.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:brightpath/features/offline_attention/offline_attention_screen.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';

/// Shared fixtures for the Feature 25 offline-attention row tests.
SyncOperation attentionOp({
  required String id,
  String table = 'attendance_records',
  SyncStatus status = SyncStatus.pending,
  String? lastError,
  int retries = 0,
  int timestamp = 1000,
  Map<String, dynamic>? data,
}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: table,
      entityId: 'entity-$id',
      data: data ?? {'id': 'entity-$id', 'status': 'present', 'notes': 'kept'},
      tenantId: 'tenant-1',
      status: status,
      lastError: lastError,
      retries: retries,
      timestamp: timestamp,
    );

Future<SyncQueueManager> attentionQueue(List<SyncOperation> ops) async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  for (final op in ops) {
    await queue.enqueue(op);
  }
  return queue;
}

DioException httpFailure(
  int status,
  Map<String, Object?> body, {
  String path = '/sync/record/attendance_records',
}) {
  final request = RequestOptions(path: path);
  return DioException(
    requestOptions: request,
    response: Response<dynamic>(
      requestOptions: request,
      statusCode: status,
      data: body,
      headers: Headers.fromMap({
        Headers.contentTypeHeader: ['application/json'],
      }),
    ),
    type: DioExceptionType.badResponse,
  );
}

DioException timeoutFailure() => DioException(
      requestOptions: RequestOptions(path: '/sync/record/attendance_records'),
      type: DioExceptionType.connectionTimeout,
    );

Map<String, Object?> envelope(
  String code,
  String transition, {
  Map<String, Object?> details = const {},
}) =>
    {
      'success': false,
      'data': null,
      'error': {
        'code': code,
        'message': 'safe',
        'message_key': 'error.${code.toLowerCase()}',
        'correlation_id': 'corr-1',
        'envelope_version': 1,
        'retryable': false,
        'client_transition': transition,
        'details': details,
      },
    };

/// [saved] is what the unified projection reads from the three stores; the
/// queue tests state that the stores hold nothing beyond the queue.
Widget attentionApp(
  SyncQueueManager queue, {
  bool online = true,
  Stream<Map<String, OfflineOperationCounts>> Function()? saved,
  double textScale = 1,
}) =>
    ProviderScope(
      overrides: [
        syncQueueProvider.overrideWithValue(queue),
        isOnlineProvider.overrideWithValue(online),
        offlineOperationCountsProvider.overrideWith(
          (_) => saved?.call() ?? Stream.value(UnifiedOfflineCounts(const {})),
        ),
      ],
      child: MaterialApp(
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        home: const OfflineAttentionScreen(),
      ),
    );
