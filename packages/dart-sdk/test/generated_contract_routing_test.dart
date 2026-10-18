import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath_api/brightpath_api.dart';
import 'package:built_collection/built_collection.dart';
import 'package:dio/dio.dart';
import 'package:one_of/one_of.dart';
import 'package:test/test.dart';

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
    final responseBody = options.uri.path == '/api/v1/financial/stats'
        ? jsonEncode({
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
          })
        : '{}';
    return ResponseBody.fromBytes(
      utf8.encode(responseBody),
      201,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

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
  });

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

  test('sync push serializes its required per-table record on the wire',
      () async {
    final attendance = SyncPushAttendanceDto(
      (builder) => builder
        ..id = '66666666-6666-4666-8666-666666666666'
        ..classId = '77777777-7777-4777-8777-777777777777'
        ..date = '2026-08-15'
        ..status = SyncPushAttendanceDtoStatusEnum.submitted,
    );
    final payload = SyncRecordControllerSyncRecordCreateRequest(
      (builder) => builder.oneOf = OneOf.fromValue4<
          SyncPushAttendanceDto,
          SyncPushGradeDto,
          SyncPushClinicVisitDto,
          SyncPushSecurityRoundDto>(value: attendance),
    );

    await sdk.getSyncApi().syncControllerSyncTable(
          table: 'attendance_records',
          syncRecordControllerSyncRecordCreateRequest: payload,
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/attendance_records');
    expect(request.contentType, Headers.jsonContentType);
    expect(request.data, {
      'id': '66666666-6666-4666-8666-666666666666',
      'class_id': '77777777-7777-4777-8777-777777777777',
      'date': '2026-08-15',
      'status': 'submitted',
    });
  });

  test('the existing sync offline-pack route still sends its request body',
      () async {
    final payload = OfflinePackRequestDto(
      (builder) => builder
        ..tables = ListBuilder(['attendance_records', 'grades'])
        ..since = '2026-08-14T00:00:00.000Z',
    );

    await sdk.getSyncApi().syncOfflineControllerGetOfflinePack(
          offlinePackRequestDto: payload,
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/offline-pack');
    expect(request.data, {
      'tables': ['attendance_records', 'grades'],
      'since': '2026-08-14T00:00:00.000Z',
    });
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
