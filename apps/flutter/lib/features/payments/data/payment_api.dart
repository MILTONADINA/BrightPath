import '../../../core/api/api_client.dart';
import '../domain/payment_model.dart';

/// Payment API client — all calls go through NestJS backend
class PaymentApi {
  final ApiClient _api;

  PaymentApi(this._api);

  /// Fetch unpaid invoices for a student
  Future<List<Invoice>> getStudentInvoices(String studentId) async {
    final response = await _api.get<dynamic>(
      '/finance/invoices',
      queryParameters: {'student_id': studentId, 'status': 'pending,partial,overdue'},
    );
    final data = response.data;
    if (data is List) {
      return data.map((e) => Invoice.fromJson(e as Map<String, dynamic>)).toList();
    }
    if (data is Map && data['data'] is List) {
      return (data['data'] as List).map((e) => Invoice.fromJson(e as Map<String, dynamic>)).toList();
    }
    return [];
  }

  /// Initiate an M-Pesa STK push. Backend: POST /finance/mpesa/initiate with a
  /// camelCase DTO (forbidNonWhitelisted rejects snake_case), wrapping the
  /// result in the standard {success, data} envelope.
  Future<MpesaInitiateResponse> initiateMpesaPayment({
    required String invoiceId,
    required String phoneNumber,
    required double amount,
  }) async {
    final response = await _api.post<dynamic>(
      '/finance/mpesa/initiate',
      data: {
        'invoiceId': invoiceId,
        'phoneNumber': phoneNumber,
        'amount': amount,
      },
    );
    return MpesaInitiateResponse.fromJson(_unwrap(response.data));
  }

  /// Poll payment status by checkout request ID. Backend:
  /// GET /finance/mpesa/status/:checkoutRequestId (envelope-wrapped).
  Future<PaymentStatus> checkPaymentStatus(String checkoutRequestId) async {
    final response = await _api.get<dynamic>(
      '/finance/mpesa/status/$checkoutRequestId',
    );
    return PaymentStatus.fromJson(_unwrap(response.data));
  }

  /// Unwraps the backend's {success, data} envelope; tolerates a bare object.
  Map<String, dynamic> _unwrap(dynamic body) {
    if (body is Map && body['data'] is Map) {
      return (body['data'] as Map).cast<String, dynamic>();
    }
    if (body is Map) return body.cast<String, dynamic>();
    return <String, dynamic>{};
  }
}
