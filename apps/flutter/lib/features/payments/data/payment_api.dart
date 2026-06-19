import '../../../core/api/api_client.dart';
import '../domain/payment_model.dart';

/// Payment API client — all calls go through NestJS backend
class PaymentApi {
  final ApiClient _api;

  PaymentApi(this._api);

  /// Fetch unpaid invoices for a student.
  ///
  /// Calls GET /financial/invoices (camelCase `studentId` query param). The
  /// backend's FinancialInvoicesController grants this read to admin/bursar/
  /// principal/parent AND `student` (R63 — the student role was previously
  /// missing, so a logged-in student's "Pay fees" flow hit a hard 403). It
  /// family-scopes any non-staff caller to their OWN records: a parent to their
  /// linked children and a student to their own invoices (childStudentIds unions
  /// the caller's students.profile_id == sub row), so no cross-family leak.
  ///
  /// When [studentId] is the placeholder `'current'`, the param is omitted so the
  /// backend resolves the authenticated caller's own children (parentScopeUserId)
  /// rather than passing a literal the DB can never match.
  ///
  /// The backend `status` filter is an exact-equality match, so a comma list
  /// would match nothing; instead we fetch all of the student's invoices and
  /// filter the unpaid ones client-side.
  Future<List<Invoice>> getStudentInvoices(String studentId) async {
    final response = await _api.get<dynamic>(
      '/financial/invoices',
      queryParameters: {
        if (studentId.isNotEmpty && studentId != 'current') 'studentId': studentId,
      },
    );
    final data = response.data;
    final List<dynamic> rows;
    if (data is List) {
      rows = data;
    } else if (data is Map && data['data'] is List) {
      rows = data['data'] as List;
    } else {
      rows = const [];
    }
    const unpaidStatuses = {'pending', 'partial', 'overdue', 'draft'};
    return rows
        .map((e) => Invoice.fromJson(e as Map<String, dynamic>))
        .where((inv) => unpaidStatuses.contains(inv.status) || inv.balance > 0)
        .toList();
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
