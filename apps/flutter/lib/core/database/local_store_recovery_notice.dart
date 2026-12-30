import 'package:material_ui/material_ui.dart';

import '../../startup_recovery.dart';

/// Identity-free ADR-011 warning, before queues, push or business UI start.
/// Source-English fallback only; no additional locale is admitted here.
class LocalStoreRecoveryNotice extends StatelessWidget {
  const LocalStoreRecoveryNotice({required this.onAcknowledge, super.key});

  final Future<void> Function() onAcknowledge;

  @override
  Widget build(BuildContext context) => StartupRecovery(
    message: 'Local changes are indeterminate. The local data on this device '
        'could not be opened and was removed. Changes not yet confirmed by '
        'the server may not have been recorded. Reconnect to reload server '
        'data. Check the server record before repeating a possibly sent change. '
        'Unsent work cannot be recovered from this device.',
    actionLabel: 'I understand — reload from the server',
    onRetry: onAcknowledge,
  );
}
