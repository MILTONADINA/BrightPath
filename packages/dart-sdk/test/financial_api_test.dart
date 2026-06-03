import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for FinancialApi
void main() {
  final instance = BrightpathApi().getFinancialApi();

  group(FinancialApi, () {
    // Check M-Pesa payment status
    //
    //Future financialControllerCheckMpesaStatus(String checkoutRequestId) async
    test('test financialControllerCheckMpesaStatus', () async {
      // TODO
    });

    // Create a fee structure
    //
    //Future financialControllerCreateFeeStructure(JsonObject body) async
    test('test financialControllerCreateFeeStructure', () async {
      // TODO
    });

    // Create an invoice
    //
    //Future financialControllerCreateInvoice(JsonObject body) async
    test('test financialControllerCreateInvoice', () async {
      // TODO
    });

    // Delete a fee structure
    //
    //Future financialControllerDeleteFeeStructure(String id) async
    test('test financialControllerDeleteFeeStructure', () async {
      // TODO
    });

    // List all fee structures
    //
    //Future financialControllerFindAllFeeStructures() async
    test('test financialControllerFindAllFeeStructures', () async {
      // TODO
    });

    // List all invoices
    //
    //Future financialControllerFindAllInvoices(String studentId, String status) async
    test('test financialControllerFindAllInvoices', () async {
      // TODO
    });

    // List all payments
    //
    //Future financialControllerFindAllPayments(String studentId) async
    test('test financialControllerFindAllPayments', () async {
      // TODO
    });

    // Get invoice by ID
    //
    //Future financialControllerFindOneInvoice(String id) async
    test('test financialControllerFindOneInvoice', () async {
      // TODO
    });

    // Get fee statistics
    //
    //Future financialControllerGetFeeStats() async
    test('test financialControllerGetFeeStats', () async {
      // TODO
    });

    // Get payment receipt
    //
    //Future financialControllerGetReceipt(String id) async
    test('test financialControllerGetReceipt', () async {
      // TODO
    });

    // Initiate M-Pesa STK push payment
    //
    //Future financialControllerInitiateMpesaPayment(JsonObject body) async
    test('test financialControllerInitiateMpesaPayment', () async {
      // TODO
    });

    // Record a payment
    //
    //Future financialControllerRecordPayment(JsonObject body) async
    test('test financialControllerRecordPayment', () async {
      // TODO
    });

    // Update a fee structure
    //
    //Future financialControllerUpdateFeeStructure(String id, JsonObject body) async
    test('test financialControllerUpdateFeeStructure', () async {
      // TODO
    });

    // Update an invoice
    //
    //Future financialControllerUpdateInvoice(String id, JsonObject body) async
    test('test financialControllerUpdateInvoice', () async {
      // TODO
    });

  });
}
