import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../../../l10n/l10n_context.dart';
import '../../domain/payer_view_model.dart';
import 'payer_payment_body.dart';

/// FR-021 shared-device privacy: the payer's detail lives in this State only
/// (no database, preference or secure-storage write). It is dropped when the
/// payer finishes, when [sessionChanges] fires (the session changed hands),
/// when the app leaves the foreground, and on dispose; a read that returns
/// after that is ignored.
class PayerPaymentScreen extends StatefulWidget {
  const PayerPaymentScreen({
    super.key,
    required this.source,
    required this.intentId,
    this.sessionChanges = const Stream<void>.empty(),
    this.onFinished,
  });

  final PayerIntentSource source;
  final String intentId;
  final Stream<void> sessionChanges;
  final VoidCallback? onFinished;

  @override
  State<PayerPaymentScreen> createState() => _PayerPaymentScreenState();
}

enum _Phase { loading, shown, cleared }

class _PayerPaymentScreenState extends State<PayerPaymentScreen>
    with WidgetsBindingObserver {
  PayerIntentRecord? _record;
  PayerTransport _transport = PayerTransport.ok;
  _Phase _phase = _Phase.loading;
  bool _busy = false;
  bool _closed = false;
  StreamSubscription<void>? _session;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _session = widget.sessionChanges.listen((_) => _clear());
    unawaited(_load());
  }

  @override
  void dispose() {
    _closed = true;
    _record = null;
    unawaited(_session?.cancel());
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // `inactive` still draws frames, so the cleared screen is what the
    // task-switcher snapshot captures; a paused app draws none.
    if (state != AppLifecycleState.resumed) _clear();
  }

  void _clear() {
    if (_closed && _phase == _Phase.cleared) return;
    _closed = true;
    if (!mounted) return;
    setState(() {
      _record = null;
      _transport = PayerTransport.ok;
      _busy = false;
      _phase = _Phase.cleared;
    });
  }

  Future<void> _load() async {
    setState(() => _busy = true);
    try {
      final next = await widget.source.read(widget.intentId);
      if (_closed || !mounted) return;
      setState(() {
        _record = next;
        _transport = PayerTransport.ok;
      });
    } on PayerTransportException catch (error) {
      if (_closed || !mounted) return;
      setState(() => _transport = error.condition);
    } on Object {
      if (_closed || !mounted) return;
      setState(() => _transport = PayerTransport.ok);
    } finally {
      if (!_closed && mounted) {
        setState(() {
          _busy = false;
          _phase = _Phase.shown;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final locale = Localizations.localeOf(context).toLanguageTag();
    return Scaffold(
      body: SafeArea(
        child: switch (_phase) {
          _Phase.loading => Semantics(
              label: l.payerLoading,
              liveRegion: true,
              child: const Center(child: CircularProgressIndicator()),
            ),
          _Phase.cleared => ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Semantics(
                  header: true,
                  child: Text(
                    l.payerClearedTitle,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                ),
                Text(l.payerClearedBody),
              ],
            ),
          _Phase.shown => PayerPaymentBody(
              view: buildPayerView(_record, _transport, locale),
              busy: _busy,
              onCheckAgain: () => unawaited(_load()),
              onFinish: () {
                _clear();
                widget.onFinished?.call();
              },
            ),
        },
      ),
    );
  }
}
