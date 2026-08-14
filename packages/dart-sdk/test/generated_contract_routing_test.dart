import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath_api/brightpath_api.dart';
import 'package:built_value/json_object.dart';
import 'package:dio/dio.dart';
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
    return ResponseBody.fromBytes(
      utf8.encode('{}'),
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
    const payload = {
      'student_id': '11111111-1111-4111-8111-111111111111',
      'amount': 1250.5,
      'payment_method': 'mpesa',
      'payment_date': '2026-08-15',
      'transaction_reference': 'TXN-CONTRACT-1',
    };

    await sdk.getFinancialApi().financialControllerRecordPayment(
          jsonObject: JsonObject(payload),
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/financial/payments');
    expect(request.data, payload);
    expect(payload, isNot(contains('receipt_number')));
  });

  test('other Financial methods retain their own canonical routes', () async {
    await sdk.getFinancialApi().financialControllerGetFeeStats();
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
  });

  test('sync push serializes its required per-table record on the wire',
      () async {
    const payload = {
      'id': '66666666-6666-4666-8666-666666666666',
      'class_id': '77777777-7777-4777-8777-777777777777',
      'date': '2026-08-15',
      'status': 'submitted',
    };

    await sdk.getSyncApi().syncControllerSyncTable(
          table: 'attendance_records',
          jsonObject: JsonObject(payload),
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/attendance_records');
    expect(request.contentType, Headers.jsonContentType);
    expect(request.data, payload);
  });

  test('the existing sync offline-pack route still sends its request body',
      () async {
    const payload = {
      'tables': ['attendance_records', 'grades'],
      'lastSync': '2026-08-14T00:00:00.000Z',
    };

    await sdk.getSyncApi().syncOfflineControllerGetOfflinePack(
          jsonObject: JsonObject(payload),
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/sync/offline-pack');
    expect(request.data, payload);
  });

  test('the separate Finance API payment lookup remains unchanged', () async {
    await sdk.getFinanceApi().financeControllerFindOnePayment(
          id: '44444444-4444-4444-8444-444444444444',
        );

    expect(adapter.requests.single.method, 'GET');
    expect(
      adapter.requests.single.uri.path,
      '/api/v1/finance/payments/44444444-4444-4444-8444-444444444444',
    );
  });
}
