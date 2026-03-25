import 'package:flutter/material.dart';

// ---------------------------------------------------------------------------
// OptimizedList
// ---------------------------------------------------------------------------

/// A high-performance scrollable list suitable for large datasets on low-end
/// devices (Samsung Galaxy A03, 2 GB RAM).
///
/// Features:
/// - [ListView.builder] under the hood — only visible items are built.
/// - Fixed [itemExtent] (when provided) enables O(1) layout calculations and
///   eliminates the need to measure each item, giving smoother flings.
/// - Keep-alive support: items can opt in via [AutomaticKeepAlive] so that
///   recently-visible items aren't destroyed on small scrolls.
/// - Automatic pagination: calls [onLoadMore] when the user scrolls within
///   [loadMoreThreshold] pixels of the bottom.
/// - Pull-to-refresh: wraps in [RefreshIndicator] when [onRefresh] is supplied.
/// - Empty / loading / error states baked in — consumers don't need to handle
///   these separately.
///
/// Example (attendance list):
/// ```dart
/// OptimizedList<AttendanceRecord>(
///   items: records,
///   itemExtent: 64,
///   itemBuilder: (ctx, item, idx) => AttendanceRow(record: item),
///   onLoadMore: ref.read(attendanceProvider.notifier).loadNextPage,
///   isLoading: state.isLoading,
/// )
/// ```
class OptimizedList<T> extends StatefulWidget {
  /// The data items to display.
  final List<T> items;

  /// Builds a single row widget. Returning a [KeepAliveItem] wrapper will
  /// cause the item to survive scrolls — use for items that are expensive
  /// to rebuild (e.g. rows with complex state).
  final Widget Function(BuildContext context, T item, int index) itemBuilder;

  /// Fixed height of each item in logical pixels.
  ///
  /// Providing this allows Flutter to skip measuring every item, which
  /// improves scroll physics on 60 Hz displays. If items have variable
  /// heights, leave this null and the list falls back to the standard
  /// auto-sizing behaviour.
  final double? itemExtent;

  /// Called when the scroll position comes within [loadMoreThreshold] pixels
  /// of the bottom of the list. Useful for cursor-based pagination.
  final Future<void> Function()? onLoadMore;

  /// Called on pull-to-refresh. If null, no [RefreshIndicator] is added.
  final Future<void> Function()? onRefresh;

  /// Distance from the bottom (in pixels) at which [onLoadMore] is triggered.
  final double loadMoreThreshold;

  /// When true a loading spinner is shown at the bottom of the list.
  final bool isLoading;

  /// Whether there are more pages to load. When false [onLoadMore] is not
  /// called even if the user reaches the bottom.
  final bool hasMore;

  /// Widget shown when [items] is empty and [isLoading] is false.
  final Widget? emptyState;

  /// Widget shown while the first page is loading ([items] is empty AND
  /// [isLoading] is true).
  final Widget? loadingState;

  /// Widget shown when there is an error and items is empty.
  final Widget? errorState;

  /// Passed directly to [ListView.builder].
  final EdgeInsetsGeometry? padding;

  /// Scroll controller — provide to synchronise with an external controller.
  final ScrollController? controller;

  const OptimizedList({
    super.key,
    required this.items,
    required this.itemBuilder,
    this.itemExtent,
    this.onLoadMore,
    this.onRefresh,
    this.loadMoreThreshold = 200,
    this.isLoading = false,
    this.hasMore = true,
    this.emptyState,
    this.loadingState,
    this.errorState,
    this.padding,
    this.controller,
  });

  @override
  State<OptimizedList<T>> createState() => _OptimizedListState<T>();
}

class _OptimizedListState<T> extends State<OptimizedList<T>> {
  late final ScrollController _scrollController;
  bool _ownController = false;
  bool _loadingMore = false;

  @override
  void initState() {
    super.initState();
    if (widget.controller != null) {
      _scrollController = widget.controller!;
    } else {
      _scrollController = ScrollController();
      _ownController = true;
    }
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    if (_ownController) _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_loadingMore || !widget.hasMore || widget.onLoadMore == null) return;

    final position = _scrollController.position;
    final remaining =
        position.maxScrollExtent - position.pixels;

    if (remaining < widget.loadMoreThreshold) {
      _loadingMore = true;
      widget.onLoadMore!().whenComplete(() {
        if (mounted) setState(() => _loadingMore = false);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    // First-page loading state.
    if (widget.isLoading && widget.items.isEmpty) {
      return widget.loadingState ?? const _DefaultLoadingState();
    }

    // Empty state (not loading).
    if (!widget.isLoading && widget.items.isEmpty) {
      final empty =
          widget.emptyState ?? const _DefaultEmptyState();
      if (widget.onRefresh != null) {
        return RefreshIndicator(
          onRefresh: widget.onRefresh!,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            child: SizedBox(
              height: 400,
              child: empty,
            ),
          ),
        );
      }
      return empty;
    }

    // Main list — total item count includes the bottom loader slot.
    final showBottomLoader =
        _loadingMore || (widget.isLoading && widget.items.isNotEmpty);
    final totalCount = widget.items.length + (showBottomLoader ? 1 : 0);

    Widget list = ListView.builder(
      controller: _scrollController,
      padding: widget.padding,
      itemCount: totalCount,
      // itemExtent enables O(1) scroll position calculation — critical for
      // large lists on low-RAM devices.
      itemExtent: widget.itemExtent,
      // cacheExtent: amount of off-screen content to keep in memory.
      // 250 px is conservative — avoids building too many off-screen items.
      cacheExtent: 250,
      physics: const AlwaysScrollableScrollPhysics(),
      itemBuilder: (context, index) {
        if (index >= widget.items.length) {
          return const _BottomLoader();
        }
        return widget.itemBuilder(context, widget.items[index], index);
      },
    );

    if (widget.onRefresh != null) {
      list = RefreshIndicator(onRefresh: widget.onRefresh!, child: list);
    }

    return list;
  }
}

// ---------------------------------------------------------------------------
// KeepAliveItem — opt-in keep-alive for expensive list items
// ---------------------------------------------------------------------------

/// Wrap expensive list items in this widget to prevent them from being
/// destroyed when scrolled just out of view.
///
/// Use sparingly — keeping too many items alive defeats the purpose of a
/// builder list. Good candidates: rows that load avatars or do heavy layout.
class KeepAliveItem extends StatefulWidget {
  final Widget child;
  const KeepAliveItem({super.key, required this.child});

  @override
  State<KeepAliveItem> createState() => _KeepAliveItemState();
}

class _KeepAliveItemState extends State<KeepAliveItem>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context); // Required by AutomaticKeepAliveClientMixin.
    return widget.child;
  }
}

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
  List<_SectionEntry<T>> _buildEntries() {
    final entries = <_SectionEntry<T>>[];
    String? currentKey;
    for (final item in items) {
      final key = sectionKey(item);
      if (key != currentKey) {
        entries.add(_SectionEntry.header(key));
        currentKey = key;
      }
      entries.add(_SectionEntry.item(item));
    }
    return entries;
  }

  @override
  Widget build(BuildContext context) {
    final entries = _buildEntries();
    int itemIndex = 0;

    return OptimizedList<_SectionEntry<T>>(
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
          return _SectionHeader(label: entry.key);
        }
        final idx = itemIndex++;
        return itemBuilder(context, entry.item as T, idx);
      },
    );
  }
}

class _SectionEntry<T> {
  final bool isHeader;
  final String key;
  final T? item;

  const _SectionEntry.header(this.key)
      : isHeader = true,
        item = null;

  const _SectionEntry.item(T item)
      : isHeader = false,
        key = '',
        item = item;
}

class _SectionHeader extends StatelessWidget {
  final String label;
  const _SectionHeader({required this.label});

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

// ---------------------------------------------------------------------------
// Default state widgets
// ---------------------------------------------------------------------------

class _DefaultLoadingState extends StatelessWidget {
  const _DefaultLoadingState();

  @override
  Widget build(BuildContext context) {
    return const Center(
      child: Padding(
        padding: EdgeInsets.all(32),
        child: CircularProgressIndicator.adaptive(),
      ),
    );
  }
}

class _DefaultEmptyState extends StatelessWidget {
  const _DefaultEmptyState();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.inbox_outlined,
            size: 48,
            color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 12),
          Text(
            'Nothing here yet',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

class _BottomLoader extends StatelessWidget {
  const _BottomLoader();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 16),
      child: Center(child: CircularProgressIndicator.adaptive()),
    );
  }
}
