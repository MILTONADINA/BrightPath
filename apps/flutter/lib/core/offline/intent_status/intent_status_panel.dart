import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'intent_status_copy.dart';
import 'intent_status_record.dart';
import 'intent_status_restore.dart';
import 'intent_status_summary_row.dart';
import 'intent_status_tile.dart';

/// Durable intent status panel (feature 41 FR-007 / US-41.4).
///
/// Shows every unsaved restored intent of the signed-in owner after a cold
/// start or live change. Status is text plus icon (never colour alone), the
/// whole panel exposes ONE polite live region whose announcement is throttled,
/// and no SnackBar is ever the only signal. Indeterminate work has no repeat
/// button and committed work has no undo.
class IntentStatusPanel extends ConsumerWidget {
  /// Re-queues the owner's failed intents (same ids, so no duplicate effect).
  final VoidCallback? onRetryFailed;

  /// Whether to pad for the status bar (false when another banner above it
  /// already does).
  final bool padTop;

  const IntentStatusPanel({super.key, this.onRetryFailed, this.padTop = true});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final restore = ref.watch(intentStatusRestoreProvider);
    return IntentStatusPanelView(
      records: restore.records,
      onRetryFailed: onRetryFailed,
      padTop: padTop,
    );
  }
}

class IntentStatusPanelView extends StatefulWidget {
  final List<IntentStatusRecord> records;
  final VoidCallback? onRetryFailed;
  final bool padTop;
  final int Function() clock;

  /// Minimum gap between two live-region announcements.
  final Duration announceThrottle;

  /// How often the visible ages are refreshed while unsaved work exists.
  final Duration ageRefresh;

  const IntentStatusPanelView({
    super.key,
    required this.records,
    this.onRetryFailed,
    this.padTop = true,
    this.clock = _wallClockMs,
    this.announceThrottle = const Duration(seconds: 10),
    this.ageRefresh = const Duration(minutes: 1),
  });

  static int _wallClockMs() => DateTime.now().millisecondsSinceEpoch;

  @override
  State<IntentStatusPanelView> createState() => _IntentStatusPanelViewState();
}

class _IntentStatusPanelViewState extends State<IntentStatusPanelView> {
  bool _expanded = false;
  String? _announced;
  bool _throttleOpen = true;
  Timer? _throttle;
  Timer? _ageTicker;

  int get _unsaved => widget.records.where((r) => !r.presentsAsSaved).length;

  String? get _desired => _unsaved == 0 ? null : unsavedSummaryText(_unsaved);

  @override
  void initState() {
    super.initState();
    _syncAnnouncement(notify: false);
    _syncAgeTicker();
  }

  @override
  void didUpdateWidget(IntentStatusPanelView oldWidget) {
    super.didUpdateWidget(oldWidget);
    // build() always follows didUpdateWidget, so no setState here.
    _syncAnnouncement(notify: false);
    _syncAgeTicker();
  }

  /// Announce the current summary at most once per [announceThrottle]. A burst
  /// of queue changes collapses into one announcement of the latest summary.
  void _syncAnnouncement({required bool notify}) {
    final desired = _desired;
    if (desired == _announced || !_throttleOpen) return;
    if (notify) {
      setState(() => _announced = desired);
    } else {
      _announced = desired;
    }
    if (desired == null) return;
    _throttleOpen = false;
    _throttle?.cancel();
    _throttle = Timer(widget.announceThrottle, () {
      if (!mounted) return;
      _throttleOpen = true;
      _syncAnnouncement(notify: true);
    });
  }

  void _syncAgeTicker() {
    if (_unsaved == 0) {
      _ageTicker?.cancel();
      _ageTicker = null;
    } else {
      _ageTicker ??= Timer.periodic(widget.ageRefresh, (_) {
        if (mounted) setState(() {});
      });
    }
  }

  @override
  void dispose() {
    _throttle?.cancel();
    _ageTicker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final unsaved = _unsaved;
    if (unsaved == 0) return const SizedBox.shrink();
    final scheme = Theme.of(context).colorScheme;
    final nowMs = widget.clock();
    final hasFailed = widget.records.any(
      (r) => r.statusKey == IntentStatusKey.failed,
    );
    return Material(
      color: scheme.secondaryContainer,
      child: SafeArea(
        top: widget.padTop,
        bottom: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            IntentStatusSummaryRow(
              unsavedCount: unsaved,
              announcedLabel: _announced,
              expanded: _expanded,
              onToggle: () => setState(() => _expanded = !_expanded),
              onRetryFailed: hasFailed ? widget.onRetryFailed : null,
            ),
            if (_expanded)
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.35,
                ),
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: widget.records.length,
                  itemBuilder: (context, index) => IntentStatusTile(
                    record: widget.records[index],
                    nowMs: nowMs,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
