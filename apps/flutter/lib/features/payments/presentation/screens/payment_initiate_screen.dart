import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../money_format.dart';
import '../../domain/mpesa_payment_confirmation.dart';
import '../../domain/mpesa_payment_rules.dart';
import '../../domain/payment_model.dart';
import '../providers/payment_provider.dart';

/// M-Pesa STK Push initiation — parent enters phone number and confirms
class PaymentInitiateScreen extends ConsumerStatefulWidget {
  final Invoice invoice;

  const PaymentInitiateScreen({super.key, required this.invoice});

  @override
  ConsumerState<PaymentInitiateScreen> createState() =>
      _PaymentInitiateScreenState();
}

class _PaymentInitiateScreenState extends ConsumerState<PaymentInitiateScreen> {
  final _phoneController = TextEditingController();
  final _amountController = TextEditingController();
  final _formKey = GlobalKey<FormState>();
  static final _phoneRegex = RegExp(r'^254[0-9]{9}$');
  // Per-invoice currency (see money_format.dart) — was hardcoded 'KES'.
  NumberFormat get _currencyFormat => feeMoneyFormat(widget.invoice.currency);

  @override
  void initState() {
    super.initState();
    // Pre-fill with 254 prefix
    _phoneController.text = '254';
    _amountController.text = defaultMpesaAmount(widget.invoice).toString();
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _amountController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final mpesaState = ref.watch(mpesaFlowProvider);

    // Navigate to pending screen when STK Push is initiated
    ref.listen(mpesaFlowProvider, (prev, next) {
      final requestedAmount = int.tryParse(_amountController.text.trim());
      if (next.status == MpesaFlowStatus.waitingForCallback &&
          next.paymentId != null &&
          next.checkoutRequestId != null &&
          requestedAmount != null) {
        context.go(
          '/payments/pending',
          extra: MpesaPaymentAttempt(
            invoice: widget.invoice,
            paymentId: next.paymentId!,
            checkoutRequestId: next.checkoutRequestId!,
            requestedAmountMinor: requestedAmount,
          ),
        );
      }
    });

    return Scaffold(
      appBar: AppBar(title: const Text('Pay via M-Pesa')),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(24),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            children: [
              // Amount display
              Card(
                color: theme.colorScheme.primaryContainer,
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    children: [
                      Text('Amount to Pay', style: theme.textTheme.bodyMedium),
                      const SizedBox(height: 4),
                      Text(
                        'Outstanding: ${_currencyFormat.format(widget.invoice.balance)}',
                        style: theme.textTheme.bodySmall,
                      ),
                      const SizedBox(height: 4),
                      TextFormField(
                        controller: _amountController,
                        keyboardType: TextInputType.number,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.headlineLarge
                            ?.copyWith(fontWeight: FontWeight.bold),
                        decoration: const InputDecoration(
                          labelText: 'Whole KES amount',
                          helperText: 'You may make a partial payment',
                        ),
                        validator: (value) =>
                            validateMpesaAmount(value, widget.invoice),
                        onChanged: (_) => setState(() {}),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Invoice: ${widget.invoice.invoiceNumber}',
                        style: theme.textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 32),

              // Phone number input
              TextFormField(
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'M-Pesa Phone Number',
                  hintText: '254712345678',
                  prefixIcon: Icon(Icons.phone),
                  helperText: 'Format: 254XXXXXXXXX (Kenya)',
                ),
                validator: (value) {
                  if (value == null || !_phoneRegex.hasMatch(value)) {
                    return 'Enter a valid Kenyan phone number (254XXXXXXXXX)';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 16),

              // Error display
              if (mpesaState.error != null)
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.error_outline,
                          color: Colors.red, size: 20),
                      const SizedBox(width: 8),
                      Expanded(
                          child: Text(mpesaState.error!,
                              style: TextStyle(color: Colors.red.shade800))),
                    ],
                  ),
                ),

              const SizedBox(height: 32),

              // Pay button
              FilledButton.icon(
                onPressed: mpesaState.status == MpesaFlowStatus.initiating
                    ? null
                    : () {
                        if (_formKey.currentState!.validate()) {
                          ref.read(mpesaFlowProvider.notifier).initiate(
                                invoiceId: widget.invoice.id,
                                phoneNumber: _phoneController.text.trim(),
                                amount: int.parse(_amountController.text),
                              );
                        }
                      },
                icon: mpesaState.status == MpesaFlowStatus.initiating
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.send),
                label: Text(
                  mpesaState.status == MpesaFlowStatus.initiating
                      ? 'Sending to your phone...'
                      : 'Pay ${_currencyFormat.format(int.tryParse(_amountController.text) ?? 0)} via M-Pesa',
                ),
                style: FilledButton.styleFrom(
                  minimumSize: const Size(double.infinity, 56),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'You will receive an M-Pesa prompt on your phone. Enter your PIN to complete the payment.',
                style: theme.textTheme.bodySmall
                    ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
