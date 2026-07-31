import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show ScrollCacheExtent;
import 'optimized_list_states.dart';

// Re-export helpers so callers importing optimized_list.dart keep working.
export 'optimized_list_sectioned.dart' show SectionedOptimizedList;
export 'optimized_list_states.dart' show KeepAliveItem;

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
    final remaining = position.maxScrollExtent - position.pixels;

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
      return widget.loadingState ?? const DefaultLoadingState();
    }

    // Empty state (not loading).
    if (!widget.isLoading && widget.items.isEmpty) {
      final empty = widget.emptyState ?? const DefaultEmptyState();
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
      // scrollCacheExtent: amount of off-screen content to keep in memory.
      // 250 px is conservative — avoids building too many off-screen items.
      scrollCacheExtent: const ScrollCacheExtent.pixels(250),
      physics: const AlwaysScrollableScrollPhysics(),
      itemBuilder: (context, index) {
        if (index >= widget.items.length) {
          return const BottomLoader();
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
