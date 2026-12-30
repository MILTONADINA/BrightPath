import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath_api/brightpath_api.dart';
import 'package:built_collection/built_collection.dart';
import 'package:dio/dio.dart';
import 'package:test/test.dart';

const _kesMoney = {
  'amount': '1250.50',
  'amount_minor': '125050',
  'currency': 'KES',
  'exponent': 2,
};

const _cannedResponses = <String, Object>{
  '/api/v1/financial/stats': {
    'success': true,
    'data': {
      'currency': 'KES',
      'totalInvoiced': '1250.50',
      'totalCollected': '1000.25',
      'totalPending': '250.25',
      'totalInvoices': 3,
      'paidCount': 2,
      'pendingCount': 1,
      'overdueCount': 0,
    },
  },
  // FinanceAdjustmentsSettlementResponseDto: every required field present,
  // so the generated 201 deserializer accepts the canonical envelope.
  '/api/v1/financial/payments': {
    'success': true,
    'data': {
      'id': '99999999-9999-4999-8999-999999999999',
      'kind': 'cash',
      'reference_namespace': 'transaction_reference',
      'reference': 'TXN-CONTRACT-1',
      'student_id': '11111111-1111-4111-8111-111111111111',
      'payer_ref': '11111111-1111-4111-8111-111111111111',
      'captured_on': '2026-08-15',
      'money': _kesMoney,
      'proposed_obligation_id': null,
      'unallocated': _kesMoney,
      'intent_id': '22222222-2222-4222-8222-222222222222',
      'replayed': false,
      'created_at': '2026-08-15T09:00:00.000Z',
    },
  },
  // TypedOfflinePackResponseDto with every required envelope field present.
  '/api/v1/sync/offline-pack': {
    'success': true,
    'data': {
      'envelope': {
        'journey_id': 'attendance.capture',
        'preload_authority': {
          'catalogue_operation_id': 'attendance_records.upsert',
        },
        'partition': {
          'principal_id': 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          'tenant_id': 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          'school_id': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          'schema_profile_version': '1',
        },
        'versions': {
          'dataset_version': '1',
          'operation_versions': ['1'],
        },
        'limits': {'max_items': 500, 'max_bytes': 1048576},
        'stale_state': {'max_age_seconds': 86400, 'on_stale': 'LOCK'},
        'local_result_label': 'LOCAL_PENDING',
        'device_loss_rpo_statement':
            'Unsent local work is lost with the device.',
      },
      'data': <String, Object>{},
    },
  },
  // The sync intent routes publish typed 201 bodies (gate [56]): the client
  // deserializes them, so the fake server answers with a valid body.
  '/api/v1/sync/intents': <String, Object>{
    'success': true,
    'id': '99999999-9999-4999-8999-999999999999',
    'created': true,
  },
  '/api/v1/sync/intents/batch': <String, Object>{
    'success': true,
    'data': [
      <String, Object>{
        'intent_id': '88888888-8888-4888-8888-888888888888',
        'status': 'COMMITTED',
      },
    ],
  },
};

class _RecordingAdapter implements HttpClientAdapter {
  final List<RequestOptions> requests = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final canned = _cannedResponses[options.uri.path];
    final responseBody = canned == null ? '{}' : jsonEncode(canned);
    return ResponseBody.fromBytes(
      utf8.encode(responseBody),
      201,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

const _attendanceIdempotencyKey = 'intent-key-66666666';

// A fixed 64-char lowercase hex value: this suite proves the wire shape,
// not how a client computes the semantic digest.
const _attendanceDigest =
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

SyncOperationRecordDto _attendanceUpsertIntent() => SyncOperationRecordDto(
      (builder) => builder
        ..operationId =
            SyncOperationRecordDtoOperationIdEnum.attendanceRecordsPeriodUpsert
        ..intentId = '88888888-8888-4888-8888-888888888888'
        ..idempotencyKey = _attendanceIdempotencyKey
        ..semanticDigest = _attendanceDigest
        ..sequence = 0
        ..dependencies = ListBuilder<String>()
        ..recordId = '66666666-6666-4666-8666-666666666666'
        ..payload.id = '66666666-6666-4666-8666-666666666666'
        ..payload.classId = '77777777-7777-4777-8777-777777777777'
        ..payload.date = Date(2026, 8, 15)
        ..payload.status = SyncPushRecordDtoStatusEnum.submitted,
    );

const _attendanceUpsertWire = {
  'operation_id': 'attendance_records.upsert',
  'intent_id': '88888888-8888-4888-8888-888888888888',
  'idempotency_key': _attendanceIdempotencyKey,
  'semantic_digest': _attendanceDigest,
  'sequence': 0,
  'dependencies': <String>[],
  'record_id': '66666666-6666-4666-8666-666666666666',
  'payload': {
    'id': '66666666-6666-4666-8666-666666666666',
    'class_id': '77777777-7777-4777-8777-777777777777',
    'date': '2026-08-15',
    'status': 'submitted',
  },
};

void main() {
  late Dio dio;
  late _RecordingAdapter adapter;
  late BrightpathApi sdk;

  setUp(() {
    dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
    adapter = _RecordingAdapter();
    dio.httpClientAdapter = adapter;
    sdk = BrightpathApi(dio: dio, interceptors: const []);
  });

  test('recordPayment posts its transaction DTO to FinancialController',
      () async {
    final payload = RecordPaymentDto(
      (builder) => builder
        ..studentId = '11111111-1111-4111-8111-111111111111'
        ..amount = '1250.50'
        ..paymentMethod = 'mpesa'
        ..paymentDate = '2026-08-15'
        ..transactionReference = 'TXN-CONTRACT-1',
    );

    final settlement =
        await sdk.getFinancialApi().financialControllerRecordPayment(
              recordPaymentDto: payload,
            );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/financial/payments');
    expect(request.data, {
      'student_id': '11111111-1111-4111-8111-111111111111',
      'amount': '1250.50',
      'payment_method': 'mpesa',
      'payment_date': '2026-08-15',
      'transaction_reference': 'TXN-CONTRACT-1',
    });
    expect(request.data, isNot(contains('receipt_number')));
    expect(settlement.data!.data.reference, 'TXN-CONTRACT-1');
    expect(settlement.data!.data.money.amount, '1250.50');
  }, timeout: const Timeout(Duration(seconds: 90)));

  test('other Financial methods retain their own canonical routes', () async {
    final stats = await sdk.getFinancialApi().financialControllerGetFeeStats();
    await sdk.getFinancialApi().financialControllerGetReceipt(
          id: '33333333-3333-4333-8333-333333333333',
        );
    await sdk
        .getFinancialApi()
        .financialFeeStructuresControllerFindAllFeeStructures();
    await sdk.getFinancialApi().financialInvoicesControllerFindOneInvoice(
          id: '55555555-5555-4555-8555-555555555555',
        );

    expect(
      adapter.requests.map((request) => request.uri.path).toList(),
      [
        '/api/v1/financial/stats',
        '/api/v1/financial/payments/33333333-3333-4333-8333-333333333333/receipt',
        '/api/v1/financial/fee-structures',
        '/api/v1/financial/invoices/55555555-5555-4555-8555-555555555555',
      ],
    );
    expect(adapter.requests.map((request) => request.method).toList(), [
      'GET',
      'GET',
      'GET',
      'GET',
    ]);
    expect(stats.data!.data.totalInvoiced, '1250.50');
    expect(stats.data!.data.totalCollected, '1000.25');
    expect(stats.data!.data.totalPending, '250.25');
  });

  test('sync intent submit serializes a closed-catalogue operation record',
      () async {
    final submitted = await sdk.getSyncApi().syncOperationControllerSubmit(
          idempotencyKey: _attendanceIdempotencyKey,
          syncOperationRecordDto: _attendanceUpsertIntent(),
        );
    expect(submitted.data!.success, isTrue);

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/intents');
    expect(request.contentType, Headers.jsonContentType);
    expect(request.headers['Idempotency-Key'], _attendanceIdempotencyKey);
    expect(request.data, _attendanceUpsertWire);
    expect(request.data, isNot(contains('table')));
  });

  test('sync intent batch wraps the same operation records under items',
      () async {
    final batch = await sdk.getSyncApi().syncOperationControllerSubmitBatch(
          idempotencyKey: _attendanceIdempotencyKey,
          syncOperationBatchDto: SyncOperationBatchDto(
            (builder) =>
                builder..items = ListBuilder([_attendanceUpsertIntent()]),
          ),
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/intents/batch');
    expect(request.contentType, Headers.jsonContentType);
    expect(request.headers['Idempotency-Key'], _attendanceIdempotencyKey);
    expect(request.data, {
      'items': [_attendanceUpsertWire],
    });
    expect(batch.data!.success, isTrue);
    expect(
        batch.data!.data.single.status, SyncBatchItemViewStatusEnum.COMMITTED);
  });

  test('legacy sync table route survives only as a body-less refusal',
      () async {
    await sdk.getSyncApi().syncControllerRefuseTableEnvelope(
          table: 'attendance_records',
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/attendance_records');
    expect(request.data, isNull);
  });

  test('the existing sync offline-pack route still sends its request body',
      () async {
    final payload = OfflinePackRequestDto(
      (builder) => builder
        ..tables = ListBuilder(['attendance_records', 'grades'])
        ..schoolId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
        ..cursor = 'signed-cursor-from-previous-pack',
    );

    final pack = await sdk.getSyncApi().syncOfflineControllerGetOfflinePack(
          offlinePackRequestDto: payload,
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/offline-pack');
    expect(request.data, {
      'tables': ['attendance_records', 'grades'],
      'school_id': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'cursor': 'signed-cursor-from-previous-pack',
    });
    expect(request.data, isNot(contains('since')));
    expect(
      pack.data!.data.envelope.partition.schoolId,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    );
  });

  test('the separate Finance API payment lookup remains unchanged', () async {
    await sdk.getFinanceApi().financePaymentsControllerFindOnePayment(
          id: '44444444-4444-4444-8444-444444444444',
        );

    expect(adapter.requests.single.method, 'GET');
    expect(
      adapter.requests.single.uri.path,
      '/api/v1/finance/payments/44444444-4444-4444-8444-444444444444',
    );
  });
}
