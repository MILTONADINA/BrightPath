import '../../../core/api/api_client.dart';
import '../../../core/api/strict_data_list.dart';
import '../domain/mpesa_payment_confirmation.dart';
import '../domain/mpesa_payment_rules.dart';
import '../domain/payment_model.dart';

const _invoiceServerCap = 100;
const _paymentsByInvoiceServerCap = 500;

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
  /// The backend `status` filter is an exact-equality match, so each payable
  /// state is requested separately. This moves the filter ahead of the
  /// backend's `take: 100`; otherwise 100 newer settled rows can hide older
  /// debt. Because the response has no completeness metadata, a page that
  /// reaches that cap is rejected instead of being presented as a complete
  /// balance (INV-TRUTH-004).
  Future<List<Invoice>> getStudentInvoices(String studentId) async {
    final pages = await Future.wait([
      for (final status in payableInvoiceStatuses)
        _getInvoicesForStatus(studentId, status),
    ]);
    return [
      for (final rows in pages)
        ...rows.map(Invoice.fromJson).where(isOutstandingInvoice),
    ];
  }

  Future<List<Map<String, dynamic>>> _getInvoicesForStatus(
    String studentId,
    String status,
  ) async {
    final response = await _api.get<dynamic>(
      '/financial/invoices',
      queryParameters: {
        if (studentId.isNotEmpty && studentId != 'current')
          'studentId': studentId,
        'status': status,
      },
    );
    final rows = parseStrictDataList(
      response.data,
      responseName: '$status invoice response',
    );
    if (rows.length >= _invoiceServerCap) {
      throw StateError(
        'Outstanding invoices exceed the complete response limit',
      );
    }
    return rows;
  }

  /// Initiate an M-Pesa STK push. Backend: POST /finance/mpesa/initiate with a
  /// camelCase DTO (forbidNonWhitelisted rejects snake_case), wrapping the
  /// result in the standard {success, data} envelope.
  Future<MpesaInitiateResponse> initiateMpesaPayment({
    required String invoiceId,
    required String phoneNumber,
    required int amount,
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

  /// Loads receipt money only after the status endpoint reports completion.
  /// The exact payment row proves what was accepted; the family-scoped invoice
  /// detail supplies the post-payment ledger used to recompute the balance.
  Future<MpesaPaymentConfirmation?> getMpesaConfirmation({
    required String paymentId,
    required String invoiceId,
  }) async {
    final responses = await Future.wait([
      _api.get<dynamic>(
        '/finance/payments/by-invoices',
        queryParameters: {'invoiceIds': invoiceId},
      ),
      _api.get<dynamic>('/financial/invoices/$invoiceId'),
    ]);
    final payments = _unwrapList(responses[0].data);
    Map<String, dynamic>? exactPayment;
    for (final row in payments) {
      if (row['id'] == paymentId) {
        exactPayment = row;
        break;
      }
    }
    if (exactPayment == null) {
      // The endpoint filters by invoice before an unpaged take:500. At that
      // exact cap, absence is not authoritative; presence remains usable
      // (INV-TRUTH-004, INV-SEC-003 preservation).
      if (payments.length >= _paymentsByInvoiceServerCap) {
        throw StateError('Payment confirmation response is incomplete');
      }
      return null;
    }
    return MpesaPaymentConfirmation.tryFromApi(
      payment: exactPayment,
      invoice: _unwrap(responses[1].data),
      expectedPaymentId: paymentId,
      expectedInvoiceId: invoiceId,
    );
  }

  /// Unwraps the backend's {success, data} envelope; tolerates a bare object.
  Map<String, dynamic> _unwrap(dynamic body) {
    if (body is Map && body['data'] is Map) {
      return (body['data'] as Map).cast<String, dynamic>();
    }
    if (body is Map) return body.cast<String, dynamic>();
    return <String, dynamic>{};
  }

  List<Map<String, dynamic>> _unwrapList(dynamic body) {
    final data = body is Map && body['data'] is List ? body['data'] : body;
    if (data is! List) return const [];
    return data
        .whereType<Map<Object?, Object?>>()
        .map((row) => row.cast<String, dynamic>())
        .toList();
  }
}
