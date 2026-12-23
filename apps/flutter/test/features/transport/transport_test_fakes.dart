import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_owner_scope.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/transport/data/transport_api.dart';
import 'package:brightpath/features/transport/data/transport_capture_service.dart';
import 'package:brightpath/features/transport/models/transport_manifest.dart';
import 'package:brightpath/features/transport/providers/transport_providers.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

const tripA = '0b0b0b0b-0000-4000-8000-00000000000a';
const studentOne = '5a5a5a5a-0000-4000-8000-000000000001';
const studentTwo = '5a5a5a5a-0000-4000-8000-000000000002';

DioException transportError(int status, String code, {String path = '/x'}) =>
    DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.badResponse,
      response: Response(
        requestOptions: RequestOptions(path: path),
        statusCode: status,
        data: {
          'error': {'code': code},
        },
      ),
    );

DioException networkDown() => DioException(
      requestOptions: RequestOptions(path: '/x'),
      type: DioExceptionType.connectionError,
      message: 'network down',
    );

Map<String, dynamic> manifestJson(List<(String, String)> learners) => {
      'tripId': tripA,
      'tripDate': '2026-10-12',
      'learners': [
        for (final (id, state) in learners)
          {
            'studentId': id,
            'name': 'Learner ${id.substring(id.length - 1)}',
            'admissionNumber': 'ADM-${id.substring(id.length - 1)}',
            'state': state,
          },
      ],
      'counts': {
        'uncertain': learners.where((l) => l.$2 == 'uncertain').length,
      },
      'progressText': '1 of ${learners.length} learners recorded',
      'physicalHeadcountRequired': true,
      'headcountPrompt':
          'Check the children on board yourself. This app does not replace your headcount.',
      'overCapacity': false,
    };

/// Transport API whose network answers are scripted per call.
class FakeTransportApi extends TransportApi {
  FakeTransportApi() : super(ApiClient(storage: FakeSecureStorage()));

  Object? manifestError;
  Map<String, dynamic> manifest = manifestJson([(studentOne, 'assigned')]);
  final sent = <Map<String, dynamic>>[];
  final answers = <Object>[]; // Map answer or an error to throw, in order.

  @override
  Future<TransportManifest> fetchManifest(String tripId) async {
    if (manifestError != null) throw manifestError!;
    return TransportManifest.fromJson(manifest);
  }

  @override
  Future<Map<String, dynamic>> send(Map<String, dynamic> queued) async {
    sent.add(Map<String, dynamic>.from(queued));
    final answer = answers.isEmpty ? <String, dynamic>{} : answers.removeAt(0);
    if (answer is Map<String, dynamic>) return answer;
    throw answer;
  }
}

/// In-memory outbox standing in for the durable queue.
class FakeOutbox {
  final ops = <String, SyncOperation>{};
  final committed = <String>[];

  TransportCaptureService service(FakeTransportApi api, {bool online = true}) =>
      TransportCaptureService(
        // The journeys cover the kept capture: transport actions are not in
        // the native catalogue, so production sends them unkept (FR-005).
        keeps: (_) => true,
        send: api.send,
        isOnline: () => online,
        enqueue: (op) async => ops.putIfAbsent(op.id, () => op),
        complete: (id) async => ops.remove(id),
        commit: (id) async {
          committed.add(id);
          ops.remove(id);
        },
        owner: () => SyncOwnerScope.require(tenantId: 't1', userId: 'u1'),
      );
}

Widget transportHarness(
  Widget child, {
  required FakeTransportApi api,
  required FakeOutbox outbox,
  bool online = true,
  List<Map<String, dynamic>> queued = const [],
}) =>
    ProviderScope(
      overrides: [
        transportApiProvider.overrideWithValue(api),
        // Empty, uninitialized: the manifest read acknowledges nothing.
        syncQueueProvider.overrideWithValue(
          isolatedSyncQueue(storage: FakeSecureStorage()),
        ),
        isOnlineProvider.overrideWithValue(online),
        transportQueuedCapturesProvider.overrideWith((ref) => queued),
        transportCaptureServiceProvider.overrideWithValue(
          outbox.service(api, online: online),
        ),
      ],
      child: MaterialApp(home: child),
    );
