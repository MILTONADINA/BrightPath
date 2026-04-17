// test/features/payments/presentation/screens/payment_result_screen_test_helpers.dart
//
// Shared helpers for PaymentResultScreen split tests.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:brightpath/features/payments/presentation/screens/payment_result_screen.dart';
import 'package:brightpath/features/payments/presentation/providers/payment_provider.dart';
import 'package:brightpath/features/payments/domain/payment_model.dart';

Invoice makeInvoice({double balance = 5000.0, String invoiceNumber = 'INV-001'}) =>
    Invoice(
      id: 'inv-result',
      invoiceNumber: invoiceNumber,
      studentId: 'stu-1',
      totalAmount: balance,
      amountPaid: balance,
      balance: balance,
      status: 'paid',
      dueDate: DateTime(2025, 12, 31),
    );

class StubMpesaNotifier extends MpesaFlowNotifier {
  @override
  MpesaFlowState build() => const MpesaFlowState();
}

Widget buildScreen({
  required Invoice invoice,
  required bool success,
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
        receiptNumber: receiptNumber,
        error: error,
      ),
    ),
  );
}
