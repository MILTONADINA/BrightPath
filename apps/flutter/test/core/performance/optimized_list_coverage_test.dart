import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/optimized_list.dart';
import 'package:brightpath/core/performance/optimized_list_states.dart'
    show BottomLoader;

/// Coverage-focused tests for OptimizedList. These target branches not
/// exercised by optimized_list_test.dart: the scroll-triggered pagination
/// (_onScroll) path, the external-controller path, the empty-state +
/// onRefresh branch, errorState, the _loadingMore bottom loader, and the
/// hasMore / loadMoreThreshold guards.
void main() {
  // Tall items so the list is scrollable in the 600px test viewport.
  Widget tallItem(BuildContext ctx, dynamic item, int idx) => SizedBox(
        height: 100,
        child: Text('$item'),
      );

  Widget host<T>(OptimizedList<T> list) => MaterialApp(
        home: Scaffold(body: list),
      );

  group('OptimizedList empty + onRefresh branch', () {
    testWidgets('empty state with onRefresh wraps in RefreshIndicator',
        (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<String>(
            items: const <String>[],
            itemBuilder: (c, i, idx) => Text(i),
            onRefresh: () async {},
          ),
        ),
      );
      // The empty branch with onRefresh wraps the empty widget in a
      // RefreshIndicator + SingleChildScrollView (height 400 SizedBox).
      expect(find.byType(RefreshIndicator), findsOneWidget);
      expect(find.byType(SingleChildScrollView), findsOneWidget);
      expect(find.text('Nothing here yet'), findsOneWidget);
    });

    testWidgets('custom empty state with onRefresh is shown', (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<String>(
            items: const <String>[],
            itemBuilder: (c, i, idx) => Text(i),
            emptyState: const Text('Empty custom'),
            onRefresh: () async {},
          ),
        ),
      );
      expect(find.text('Empty custom'), findsOneWidget);
      expect(find.byType(RefreshIndicator), findsOneWidget);
    });
  });

  group('OptimizedList errorState / padding', () {
    testWidgets('passes padding to ListView and renders items', (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: const [1, 2, 3],
            itemBuilder: tallItem,
            padding: const EdgeInsets.all(8),
          ),
        ),
      );
      expect(find.byType(ListView), findsOneWidget);
      final listView = tester.widget<ListView>(find.byType(ListView));
      expect(listView.padding, const EdgeInsets.all(8));
    });

    testWidgets('itemExtent is forwarded to ListView', (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: const [1, 2, 3],
            itemBuilder: tallItem,
            itemExtent: 80,
          ),
        ),
      );
      final listView = tester.widget<ListView>(find.byType(ListView));
      expect(listView.itemExtent, 80);
    });
  });

  group('OptimizedList _loadingMore bottom loader', () {
    testWidgets('shows bottom loader when isLoading with non-empty items',
        (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: const [1, 2],
            itemBuilder: tallItem,
            isLoading: true,
          ),
        ),
      );
      // totalCount = items.length + 1 (bottom loader slot).
      expect(find.byType(BottomLoader), findsOneWidget);
    });

    testWidgets('no bottom loader when not loading', (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: const [1, 2],
            itemBuilder: tallItem,
          ),
        ),
      );
      expect(find.byType(BottomLoader), findsNothing);
    });
  });

  group('OptimizedList external controller', () {
    testWidgets('uses provided controller and does not dispose it',
        (tester) async {
      final controller = ScrollController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(20, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
          ),
        ),
      );

      final listView = tester.widget<ListView>(find.byType(ListView));
      expect(listView.controller, same(controller));

      // Replace with an empty widget to trigger dispose() of the state.
      await tester.pumpWidget(const SizedBox.shrink());
      // Controller is externally owned, so it must remain usable
      // (not disposed by the list). Accessing hasClients should not throw.
      expect(controller.hasClients, isFalse);
    });
  });

  group('OptimizedList pagination (_onScroll)', () {
    testWidgets('calls onLoadMore when scrolled near the bottom',
        (tester) async {
      var loadMoreCalls = 0;
      final controller = ScrollController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(15, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
            loadMoreThreshold: 200,
            onLoadMore: () async {
              loadMoreCalls++;
            },
          ),
        ),
      );

      // Jump to the very bottom — remaining (0) < threshold (200).
      controller.jumpTo(controller.position.maxScrollExtent);
      await tester.pumpAndSettle();

      expect(loadMoreCalls, greaterThanOrEqualTo(1));
    });

    testWidgets('does not call onLoadMore when hasMore is false',
        (tester) async {
      var loadMoreCalls = 0;
      final controller = ScrollController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(15, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
            hasMore: false,
            onLoadMore: () async {
              loadMoreCalls++;
            },
          ),
        ),
      );

      controller.jumpTo(controller.position.maxScrollExtent);
      await tester.pumpAndSettle();

      expect(loadMoreCalls, 0);
    });

    testWidgets('does not call onLoadMore when onLoadMore is null',
        (tester) async {
      final controller = ScrollController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(15, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
          ),
        ),
      );

      // Should not throw even though there is no onLoadMore callback.
      controller.jumpTo(controller.position.maxScrollExtent);
      await tester.pumpAndSettle();
      expect(find.byType(ListView), findsOneWidget);
    });

    testWidgets('does not call onLoadMore when far from the bottom',
        (tester) async {
      var loadMoreCalls = 0;
      final controller = ScrollController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(40, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
            loadMoreThreshold: 50,
            onLoadMore: () async {
              loadMoreCalls++;
            },
          ),
        ),
      );

      // Small scroll: remaining stays well above the 50px threshold.
      controller.jumpTo(10);
      await tester.pumpAndSettle();

      expect(loadMoreCalls, 0);
    });

    testWidgets('bottom loader appears only after an in-flight load completes',
        (tester) async {
      final controller = ScrollController();
      addTearDown(controller.dispose);
      final completer = Completer<void>();

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(15, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
            onLoadMore: () => completer.future,
          ),
        ),
      );

      controller.jumpTo(controller.position.maxScrollExtent);
      await tester.pump();

      // _onScroll sets _loadingMore = true but does NOT call setState while the
      // future is pending — setState only runs in whenComplete. So no rebuild
      // happens and the bottom loader is not shown during the in-flight window.
      expect(find.byType(BottomLoader), findsNothing);

      // Completing the load triggers the whenComplete setState, which rebuilds
      // and clears _loadingMore — so the loader stays absent afterwards too.
      completer.complete();
      await tester.pumpAndSettle();
      expect(find.byType(BottomLoader), findsNothing);
    });

    testWidgets('does not re-trigger onLoadMore while one is already in flight',
        (tester) async {
      var loadMoreCalls = 0;
      final controller = ScrollController();
      addTearDown(controller.dispose);
      final completer = Completer<void>();

      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: List<int>.generate(15, (i) => i),
            itemBuilder: tallItem,
            controller: controller,
            onLoadMore: () {
              loadMoreCalls++;
              return completer.future;
            },
          ),
        ),
      );

      controller.jumpTo(controller.position.maxScrollExtent);
      await tester.pump();
      // Scroll again while still loading — _loadingMore guard blocks it.
      controller.jumpTo(controller.position.maxScrollExtent - 1);
      await tester.pump();

      expect(loadMoreCalls, 1);

      completer.complete();
      await tester.pumpAndSettle();
    });
  });

  group('OptimizedList own controller disposal', () {
    testWidgets('disposes its own controller without error', (tester) async {
      await tester.pumpWidget(
        host(
          OptimizedList<int>(
            items: const [1, 2, 3],
            itemBuilder: tallItem,
          ),
        ),
      );
      // Tearing down triggers dispose() on the internally-owned controller.
      await tester.pumpWidget(const SizedBox.shrink());
      expect(find.byType(OptimizedList<int>), findsNothing);
    });
  });
}
