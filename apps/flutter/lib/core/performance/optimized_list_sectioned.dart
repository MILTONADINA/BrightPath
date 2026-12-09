import 'package:material_ui/material_ui.dart';
import 'optimized_list.dart';

// ---------------------------------------------------------------------------
// SectionedOptimizedList — grouped variant (e.g. alphabetical student roster)
// ---------------------------------------------------------------------------

/// A sectioned list that groups [items] by a string key.
///
/// The section header is a compact sticky-style divider row. Items within
/// each section are rendered with [itemBuilder].
///
/// Internally uses a single flat [OptimizedList] with mixed item types for
/// maximum scroll performance — no nested [ListView]s.
class SectionedOptimizedList<T> extends StatelessWidget {
  final List<T> items;

  /// Returns the section key for an item (e.g. first letter of name).
  final String Function(T item) sectionKey;

  final Widget Function(BuildContext context, T item, int index) itemBuilder;
  final double? itemExtent;
  final double? headerExtent;
  final Future<void> Function()? onRefresh;
  final Future<void> Function()? onLoadMore;
  final bool isLoading;
  final bool hasMore;
  final EdgeInsetsGeometry? padding;

  const SectionedOptimizedList({
    super.key,
    required this.items,
    required this.sectionKey,
    required this.itemBuilder,
    this.itemExtent,
    this.headerExtent = 36,
    this.onRefresh,
    this.onLoadMore,
    this.isLoading = false,
    this.hasMore = true,
    this.padding,
  });

  /// Flattens items + headers into a single list for the builder.
  List<SectionEntry<T>> _buildEntries() {
    final entries = <SectionEntry<T>>[];
    String? currentKey;
    for (final item in items) {
      final key = sectionKey(item);
      if (key != currentKey) {
        entries.add(SectionEntry.header(key));
        currentKey = key;
      }
      entries.add(SectionEntry.item(item));
    }
    return entries;
  }

  @override
  Widget build(BuildContext context) {
    final entries = _buildEntries();
    int itemIndex = 0;

    return OptimizedList<SectionEntry<T>>(
      items: entries,
      // itemExtent only works cleanly when headers and items have the same
      // height. When they differ, omit it.
      itemExtent: null,
      onRefresh: onRefresh,
      onLoadMore: onLoadMore,
      isLoading: isLoading,
      hasMore: hasMore,
      padding: padding,
      itemBuilder: (context, entry, _) {
        if (entry.isHeader) {
          return SectionHeader(label: entry.key);
        }
        final idx = itemIndex++;
        return itemBuilder(context, entry.item as T, idx);
      },
    );
  }
}

class SectionEntry<T> {
  final bool isHeader;
  final String key;
  final T? item;

  const SectionEntry.header(this.key)
      : isHeader = true,
        item = null;

  const SectionEntry.item(this.item)
      : isHeader = false,
        key = '';
}

class SectionHeader extends StatelessWidget {
  final String label;
  const SectionHeader({super.key, required this.label});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      height: 36,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      color: theme.colorScheme.surfaceContainerLow,
      alignment: Alignment.centerLeft,
      child: Text(
        label,
        style: theme.textTheme.labelSmall?.copyWith(
          color: theme.colorScheme.onSurfaceVariant,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.8,
        ),
      ),
    );
  }
}
