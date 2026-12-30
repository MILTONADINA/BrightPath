import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';

/// Loading placeholder for the timetable (US-89.6): a static list of
/// slot-card shapes instead of a blocking spinner.
///
/// It uses no animation package and no ticker, so it costs nothing on a
/// low-end device and settles immediately. The whole list is one semantics
/// node announced as "Loading timetable"; the grey shapes are hidden from
/// screen readers.
class TimetableLoadingSkeleton extends StatelessWidget {
  const TimetableLoadingSkeleton({super.key, this.placeholderCount = 5});

  /// Number of slot-card shapes drawn.
  final int placeholderCount;

  @override
  Widget build(BuildContext context) {
    final shade = Theme.of(context).colorScheme.surfaceContainerHighest;
    return Semantics(
      container: true,
      liveRegion: true,
      label: context.l10n.timetableLoading,
      excludeSemantics: true,
      child: ListView.builder(
        key: const ValueKey('timetable-loading-skeleton'),
        padding: const EdgeInsets.all(16),
        physics: const NeverScrollableScrollPhysics(),
        itemCount: placeholderCount,
        itemBuilder: (_, __) => _SkeletonSlot(shade: shade),
      ),
    );
  }
}

/// One slot-card shape: a time column and a card with two text bars, the
/// same footprint as a real slot card (at least 48dp high).
class _SkeletonSlot extends StatelessWidget {
  const _SkeletonSlot({required this.shade});

  final Color shade;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 50,
              child: Align(
                alignment: Alignment.topLeft,
                child: _Bar(shade: shade, width: 36, height: 12),
              ),
            ),
            Expanded(
              child: Card(
                margin: EdgeInsets.zero,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _Bar(shade: shade, width: 140, height: 14),
                      const SizedBox(height: 8),
                      _Bar(shade: shade, width: 90, height: 10),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Bar extends StatelessWidget {
  const _Bar({required this.shade, required this.width, required this.height});

  final Color shade;
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: shade,
        borderRadius: BorderRadius.circular(4),
      ),
    );
  }
}
