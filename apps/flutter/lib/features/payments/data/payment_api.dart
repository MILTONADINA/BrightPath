import '../../../core/api/api_client.dart';
import '../domain/payment_model.dart';

/// Payment API client — all calls go through NestJS backend
class PaymentApi {
  final ApiClient _api;

  PaymentApi(this._api);

  /// Fetch unpaid invoices for a student
  Future<List<Invoice>> getStudentInvoices(String studentId) async {
    final response = await _api.get<dynamic>(
      '/financial/invoices',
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

  /// Initiate M-Pesa STK Push via the financial endpoint
  Future<MpesaInitiateResponse> initiateMpesaPayment({
    required String invoiceId,
    required String phoneNumber,
    required double amount,
  }) async {
    final response = await _api.post<dynamic>(
      '/financial/mpesa/stk-push',
      data: {
        'invoice_id': invoiceId,
        'phone_number': phoneNumber,
        'amount': amount,
      },
    );
    return MpesaInitiateResponse.fromJson(response.data as Map<String, dynamic>);
  }

  /// Poll payment status by checkout request ID
  Future<PaymentStatus> checkPaymentStatus(String checkoutRequestId) async {
    final response = await _api.get<dynamic>(
      '/financial/mpesa/status/$checkoutRequestId',
    );
    return PaymentStatus.fromJson(response.data as Map<String, dynamic>);
  }
}
