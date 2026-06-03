import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for FinanceApi
void main() {
  final instance = BrightpathApi().getFinanceApi();

  group(FinanceApi, () {
    // Auto-match unreconciled payments
    //
    //Future financeControllerAutoMatchPayments() async
    test('test financeControllerAutoMatchPayments', () async {
      // TODO
    });

    // Create a payment plan
    //
    //Future financeControllerCreatePaymentPlan() async
    test('test financeControllerCreatePaymentPlan', () async {
      // TODO
    });

    // Export financial report as Excel
    //
    //Future financeControllerExportReport(String startDate, String endDate) async
    test('test financeControllerExportReport', () async {
      // TODO
    });

    // Get a fee structure by ID
    //
    //Future financeControllerFindOneFeeStructure(String id) async
    test('test financeControllerFindOneFeeStructure', () async {
      // TODO
    });

    // Get a payment by ID
    //
    //Future financeControllerFindOnePayment(String id) async
    test('test financeControllerFindOnePayment', () async {
      // TODO
    });

    // Get recent invoices
    //
    //Future financeControllerGetRecentInvoices(num limit) async
    test('test financeControllerGetRecentInvoices', () async {
      // TODO
    });

    // Get recent payments
    //
    //Future financeControllerGetRecentPayments(num limit) async
    test('test financeControllerGetRecentPayments', () async {
      // TODO
    });

    // Get reconciliation history
    //
    //Future financeControllerGetReconciliationHistory(num limit) async
    test('test financeControllerGetReconciliationHistory', () async {
      // TODO
    });

    // Get financial summary for a student
    //
    //Future financeControllerGetStudentFinancialSummary(String studentId) async
    test('test financeControllerGetStudentFinancialSummary', () async {
      // TODO
    });

    // Get financial summary
    //
    //Future financeControllerGetSummary() async
    test('test financeControllerGetSummary', () async {
      // TODO
    });

    // Get unmatched payments
    //
    //Future financeControllerGetUnmatchedPayments() async
    test('test financeControllerGetUnmatchedPayments', () async {
      // TODO
    });

    // Get unpaid invoices
    //
    //Future financeControllerGetUnpaidInvoices() async
    test('test financeControllerGetUnpaidInvoices', () async {
      // TODO
    });

    // Reconcile a payment with a receipt
    //
    //Future financeControllerReconcilePayment(String id) async
    test('test financeControllerReconcilePayment', () async {
      // TODO
    });

    // Manually reconcile a payment to an invoice
    //
    //Future financeControllerReconcilePaymentManual() async
    test('test financeControllerReconcilePaymentManual', () async {
      // TODO
    });

    // Verify receipt number uniqueness
    //
    //Future financeControllerVerifyReceiptUniqueness() async
    test('test financeControllerVerifyReceiptUniqueness', () async {
      // TODO
    });

  });
}
