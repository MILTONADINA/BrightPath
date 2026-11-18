// test/features/payments/data/payment_api_test_helpers.dart
//
// Shared helpers for payment_api split tests.

import 'package:dio/dio.dart';
import 'package:brightpath/core/api/api_client.dart';

import '../../../helpers/fake_secure_storage.dart';

class FakeApiClient extends ApiClient {
  final Map<String, dynamic> _getResponses;
  final Map<String, dynamic> _postResponses;
  final dynamic Function(String, Map<String, dynamic>?)? _getHandler;
  final List<({String path, Map<String, dynamic>? queryParameters})> getCalls =
      [];

  FakeApiClient({
    Map<String, dynamic> getResponses = const {},
    Map<String, dynamic> postResponses = const {},
    dynamic Function(String, Map<String, dynamic>?)? getHandler,
  })  : _getResponses = getResponses,
        _postResponses = postResponses,
        _getHandler = getHandler,
        super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getCalls.add((path: path, queryParameters: queryParameters));
    final data =
        _getHandler?.call(path, queryParameters) ?? _getResponses[path];
    return Response<T>(
      data: data as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    final responseData = _postResponses[path];
    return Response<T>(
      data: responseData as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

Map<String, dynamic> invoiceJson({
  String id = 'inv-1',
  String invoiceNumber = 'INV-001',
  String status = 'pending',
  double balance = 5000.0,
}) =>
    {
      'id': id,
      'invoice_number': invoiceNumber,
      'student_id': 'stu-1',
      'total_amount': balance,
      'amount_paid': 0.0,
      'balance': balance,
      'status': status,
      'currency': 'KES',
      'due_date': '2025-06-30T00:00:00.000Z',
      // Matches the real backend GET /financial/invoices shape: the Prisma
      // relation key is camelCase `invoiceItems` (no snake_case transform).
      'invoiceItems': <Map<String, dynamic>>[],
    };
