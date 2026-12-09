import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../l10n/l10n_context.dart';
import '../providers/payment_provider.dart';
import '../../domain/mpesa_payment_confirmation.dart';
import '../../domain/payment_model.dart';

/// Checkouts whose outcome may come only from the authenticated status read
/// (feature 27 FR-004, US-27.4; BP-NATIVE-OFFLINE-BOUNDARY-001).
///
/// A checkout is marked when its pending screen is shown again after it went
/// away, which happens when the route gate hid it for lack of a connection or
/// the app was resumed. A marked checkout shows "pending reconciliation" until
/// the authenticated read proves settled, returned or indeterminate; push,
/// interface-online and provider acceptance never stand in for that read.
class PaymentReconciliationMarks extends Notifier<Set<String>> {
  final Set<String> _shown = <String>{};

  @override
  Set<String> build() => const <String>{};

  /// Records that the pending screen showed [checkoutId]. Returns true when it
  /// had been shown before, so the outcome must be reconciled.
  bool noteShown(String checkoutId) {
    if (_shown.add(checkoutId)) return false;
    if (!state.contains(checkoutId)) state = {...state, checkoutId};
    return true;
  }

  /// Forgets [checkoutId] once the authenticated read resolved it.
  void clear(String checkoutId) {
    _shown.remove(checkoutId);
    if (state.contains(checkoutId)) state = {...state}..remove(checkoutId);
  }
}

final paymentReconciliationMarksProvider =
    NotifierProvider<PaymentReconciliationMarks, Set<String>>(
  PaymentReconciliationMarks.new,
);

/// Waiting for the authoritative M-Pesa outcome. The flow notifier polls the
/// authenticated status read; this screen leaves only on a settled read that
/// carries the authoritative confirmation, or on a returned (failed or
/// cancelled) read.
class PaymentPendingScreen extends ConsumerStatefulWidget {
  final MpesaPaymentAttempt attempt;

  const PaymentPendingScreen({super.key, required this.attempt});

  Invoice get invoice => attempt.invoice;

  @override
  ConsumerState<PaymentPendingScreen> createState() =>
      _PaymentPendingScreenState();
}

class _PaymentPendingScreenState extends ConsumerState<PaymentPendingScreen> {
  bool _left = false;

  String get _checkoutId => widget.attempt.checkoutRequestId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final marks = ref.read(paymentReconciliationMarksProvider.notifier);
      if (marks.noteShown(_checkoutId)) {
        // Shown again (reconnect or resume): ask the authenticated read now.
        ref.read(mpesaFlowProvider.notifier).forceCheck();
      }
      // The flow may have resolved while this screen was hidden.
      _leaveIfResolved(ref.read(mpesaFlowProvider));
    });
  }

  /// Leaves only on an authoritative outcome for this checkout. A completed
  /// status without the authoritative confirmation stays pending.
  void _leaveIfResolved(MpesaFlowState next) {
    if (_left || !mounted) return;
    final other = next.checkoutRequestId;
    if (other != null && other != _checkoutId) return;
    final settled =
        next.status == MpesaFlowStatus.completed && next.confirmation != null;
    final returned = next.status == MpesaFlowStatus.failed;
    if (!settled && !returned) return;
    _left = true;
    ref.read(paymentReconciliationMarksProvider.notifier).clear(_checkoutId);
    context.go(
      '/payments/result',
      extra: {
        'invoice': widget.invoice,
        'success': settled,
        'receiptNumber': next.receiptNumber,
        'confirmation': next.confirmation,
        'error': next.error,
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final mpesaState = ref.watch(mpesaFlowProvider);
    final marked =
        ref.watch(paymentReconciliationMarksProvider).contains(_checkoutId);
    final theme = Theme.of(context);
    final l10n = context.l10n;
    final timedOut = mpesaState.status == MpesaFlowStatus.reconciliationPending;
    final needsReconciliation = timedOut || marked;

    ref.listen(mpesaFlowProvider, (prev, next) => _leaveIfResolved(next));

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.processingPayment),
        automaticallyImplyLeading:
            false, // Don't allow back — payment in progress
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 120,
                height: 120,
                decoration: BoxDecoration(
                  color: theme.colorScheme.primaryContainer,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.phone_android,
                  size: 56,
                  color: theme.colorScheme.primary,
                ),
              ),
              const SizedBox(height: 32),
              Semantics(
                liveRegion: true,
                child: Text(
                  needsReconciliation
                      ? l10n.paymentPendingHeadline
                      : l10n.checkYourPhone,
                  key: needsReconciliation
                      ? const Key('payment-pending-reconciliation')
                      : const Key('payment-pending-check-phone'),
                  style: theme.textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                timedOut
                    ? l10n.mpesaUnknownPending
                    : marked
                        ? l10n.offlinePendingReconciliation
                        : l10n.mpesaPromptPendingInstruction,
                style: theme.textTheme.bodyMedium
                    ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 32),
              if (!needsReconciliation)
                const SizedBox(
                  width: 200,
                  child: LinearProgressIndicator(),
                ),
              const SizedBox(height: 12),
              Text(
                needsReconciliation
                    ? l10n.pendingNotFailure
                    : l10n.waitingForConfirmation,
                style: theme.textTheme.bodySmall
                    ?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
              const SizedBox(height: 48),
              if (mpesaState.status == MpesaFlowStatus.waitingForCallback ||
                  needsReconciliation)
                OutlinedButton(
                  // Re-queries the authenticated status read without tearing
                  // down the in-flight flow (the checkout id and poll timer
                  // are preserved; invalidating would strand the payment).
                  onPressed: () =>
                      ref.read(mpesaFlowProvider.notifier).forceCheck(),
                  child: Text(l10n.checkStatus),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
