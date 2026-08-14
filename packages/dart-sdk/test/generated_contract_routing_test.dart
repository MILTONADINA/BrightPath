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
    dio.transformer = SyncTransformer(
      jsonEncodeCallback: (value) => jsonEncode(
        value is JsonObject ? value.value : value,
      ),
    );
    adapter = _RecordingAdapter();
    dio.httpClientAdapter = adapter;
    sdk = BrightpathApi(dio: dio, interceptors: const []);
  });

  test('recordPayment posts its transaction DTO to FinancialController', () async {
    const payload = {
      'student_id': '11111111-1111-4111-8111-111111111111',
      'amount': 1250.5,
      'payment_method': 'mpesa',
      'payment_date': '2026-08-15',
      'transaction_reference': 'TXN-CONTRACT-1',
    };

    await sdk.getFinancialApi().financialControllerRecordPayment(
          body: JsonObject(payload),
        );

    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.uri.path, '/api/v1/financial/payments');
    expect((request.data as JsonObject).value, payload);
    expect(payload, isNot(contains('receipt_number')));
  });

  test('other Financial methods retain their own canonical routes', () async {
    await sdk.getFinancialApi().financialControllerGetFeeStats();
    await sdk.getFinancialApi().financialControllerInitiateMpesaPayment(
          body: JsonObject(const {
            'invoice_id': '22222222-2222-4222-8222-222222222222',
            'phone_number': '+254700000000',
            'amount': 500,
          }),
        );
    await sdk.getFinancialApi().financialControllerGetReceipt(
          id: '33333333-3333-4333-8333-333333333333',
        );

    expect(
      adapter.requests.map((request) => request.uri.path).toList(),
      [
        '/api/v1/financial/stats',
        '/api/v1/financial/mpesa/stk-push',
        '/api/v1/financial/payments/33333333-3333-4333-8333-333333333333/receipt',
      ],
    );
    expect(adapter.requests.map((request) => request.method).toList(), [
      'GET',
      'POST',
      'GET',
    ]);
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
