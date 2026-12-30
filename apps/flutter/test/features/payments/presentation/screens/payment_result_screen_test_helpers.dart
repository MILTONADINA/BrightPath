// test/features/payments/presentation/screens/payment_result_screen_test_helpers.dart
//
// Shared helpers for PaymentResultScreen split tests.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_result_screen.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/mpesa_payment_confirmation.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

Invoice makeInvoice({
  double totalAmount = 5000.0,
  double amountPaid = 0,
  double balance = 5000.0,
  String invoiceNumber = 'INV-001',
}) =>
    Invoice(
      id: 'inv-result',
      invoiceNumber: invoiceNumber,
      studentId: 'stu-1',
      totalAmount: totalAmount,
      amountPaid: amountPaid,
      balance: balance,
      status: 'paid',
      dueDate: DateTime(2025, 12, 31),
    );

MpesaPaymentConfirmation makeConfirmation({
  int receivedAmountMinor = 500000,
  int balanceMinor = 0,
  String invoiceNumber = 'INV-001',
  String? receiptNumber,
}) =>
    MpesaPaymentConfirmation(
      paymentId: 'pay-result',
      invoiceId: 'inv-result',
      invoiceNumber: invoiceNumber,
      currency: 'KES',
      receivedAmountMinor: receivedAmountMinor,
      balanceMinor: balanceMinor,
      receiptNumber: receiptNumber,
    );

class StubMpesaNotifier extends MpesaFlowNotifier {
  @override
  MpesaFlowState build() => const MpesaFlowState();
}

Widget buildScreen({
  required Invoice invoice,
  required bool success,
  MpesaPaymentConfirmation? confirmation,
  bool attachDefaultConfirmation = true,
  String? receiptNumber,
  String? error,
}) {
  return ProviderScope(
    overrides: [
      mpesaFlowProvider.overrideWith(() => StubMpesaNotifier()),
    ],
    child: MaterialApp(
      home: PaymentResultScreen(
        invoice: invoice,
        success: success,
        confirmation: confirmation ??
            (success && attachDefaultConfirmation
                ? makeConfirmation(invoiceNumber: invoice.invoiceNumber)
                : null),
        receiptNumber: receiptNumber,
        error: error,
      ),
    ),
  );
}
