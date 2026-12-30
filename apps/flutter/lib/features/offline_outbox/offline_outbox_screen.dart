import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/offline/typed_operation_record.dart';
import 'outbox_copy.dart';
import 'outbox_providers.dart';
import 'outbox_recovery.dart';
import 'outbox_tile.dart';

/// Feature 39 FR-002 / Screen Requirements (native, Material 3): the typed
/// outbox. Per-journey banners say what is waiting ("2 attendance marks
/// waiting to upload"), every record shows its state in text with one
/// recovery action, the device-loss RPO is always stated, and the whole list
/// locks after revocation or when the offline window expires.
const String kOfflineOutboxRoute = '/offline/outbox';

class OfflineOutboxScreen extends ConsumerWidget {
  const OfflineOutboxScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lock = ref.watch(outboxLockProvider);
    final records = ref.watch(outboxRecordsProvider);
    return Scaffold(
      appBar: AppBar(title: const Text(kOutboxTitle)),
      body: records.when(
        loading: () => Center(
          child: Semantics(
            liveRegion: true,
            label: 'Loading changes waiting on this device',
            child: const CircularProgressIndicator(),
          ),
        ),
        error: (_, __) =>
            const _Message(icon: Icons.error_outline, text: kOutboxLoadError),
        data: (rows) => _OutboxBody(rows: rows, lock: lock),
      ),
    );
  }
}

class _OutboxBody extends ConsumerWidget {
  const _OutboxBody({required this.rows, required this.lock});
  final List<OutboxOperationRecord> rows;
  final OutboxLock lock;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final allLocked =
        rows.isNotEmpty && rows.every((r) => r.state == OutboxState.locked);
    final lockText = switch (lock) {
      OutboxLock.revoked => kOutboxRevokedLock,
      OutboxLock.windowExpired => kOutboxWindowLock,
      OutboxLock.none => allLocked ? kOutboxLocked : null,
    };
    if (rows.isEmpty && lockText == null) {
      return const _Message(icon: Icons.inbox_outlined, text: kOutboxEmpty);
    }
    final waiting = <String, int>{};
    for (final r in rows) {
      if (r.state == OutboxState.locked || r.state == OutboxState.done) {
        continue;
      }
      final noun = journeyNoun(r.catalogueOperationId);
      waiting[noun] = (waiting[noun] ?? 0) + 1;
    }
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        if (lockText != null)
          _Banner(
            icon: Icons.lock_outline,
            text: lockText,
            key: const Key('outbox-locked'),
          ),
        if (lockText == null)
          for (final e in waiting.entries)
            _Banner(
              icon: Icons.schedule,
              text: journeyWaitingLabel(e.value, e.key),
            ),
        const _Banner(
          icon: Icons.phone_android,
          text: kDeviceLossRpoStatement,
          key: Key('outbox-rpo'),
        ),
        for (final r in rows)
          OutboxTile(
            key: ValueKey(r.intentId),
            record: r,
            locked: lockText != null,
            // Locked list: export is the only action (nothing is sent).
            onAction: () => lockText != null
                ? copyRecordDetails(context, r)
                : runRecovery(context, ref, r),
          ),
      ],
    );
  }
}

/// Status line announced to screen readers when it appears or changes.
class _Banner extends StatelessWidget {
  const _Banner({super.key, required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        constraints: const BoxConstraints(minHeight: 48),
        margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: scheme.secondaryContainer,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: scheme.onSecondaryContainer),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                text,
                softWrap: true,
                style: TextStyle(color: scheme.onSecondaryContainer),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(24),
    children: [
      Icon(icon, size: 48),
      const SizedBox(height: 16),
      Semantics(
        liveRegion: true,
        child: Text(text, textAlign: TextAlign.center),
      ),
      const SizedBox(height: 16),
      const Text(kDeviceLossRpoStatement, textAlign: TextAlign.center),
    ],
  );
}
