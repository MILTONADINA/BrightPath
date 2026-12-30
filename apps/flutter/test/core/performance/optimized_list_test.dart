import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/performance/optimized_list.dart';

void main() {
  Widget buildList<T>({
    required List<T> items,
    Widget Function(BuildContext, T, int)? itemBuilder,
    bool isLoading = false,
    bool hasMore = true,
    Widget? emptyState,
    Widget? loadingState,
    Future<void> Function()? onRefresh,
    Future<void> Function()? onLoadMore,
    double? itemExtent,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: OptimizedList<T>(
          items: items,
          itemBuilder: itemBuilder ??
              (ctx, item, idx) => ListTile(title: Text('$item')),
          isLoading: isLoading,
          hasMore: hasMore,
          emptyState: emptyState,
          loadingState: loadingState,
          onRefresh: onRefresh,
          onLoadMore: onLoadMore,
          itemExtent: itemExtent,
        ),
      ),
    );
  }

  testWidgets('OptimizedList renders', (tester) async {
    await tester.pumpWidget(buildList(items: const <String>[]));
    expect(find.byType(OptimizedList<String>), findsOneWidget);
  });

  testWidgets('shows default loading state when isLoading and items empty',
      (tester) async {
    await tester.pumpWidget(buildList(
      items: const <String>[],
      isLoading: true,
    ),);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows custom loading state widget', (tester) async {
    await tester.pumpWidget(buildList(
      items: const <String>[],
      isLoading: true,
      loadingState: const Text('Custom Loading'),
    ),);
    expect(find.text('Custom Loading'), findsOneWidget);
  });

  testWidgets('shows default empty state when items is empty and not loading',
      (tester) async {
    await tester.pumpWidget(buildList(items: const <String>[]));
    expect(find.text('Nothing here yet'), findsOneWidget);
  });

  testWidgets('shows custom empty state widget', (tester) async {
    await tester.pumpWidget(buildList(
      items: const <String>[],
      emptyState: const Text('No data found'),
    ),);
    expect(find.text('No data found'), findsOneWidget);
  });

  testWidgets('renders items in list', (tester) async {
    await tester.pumpWidget(buildList(
      items: ['Apple', 'Banana', 'Cherry'],
    ),);
    expect(find.text('Apple'), findsOneWidget);
    expect(find.text('Banana'), findsOneWidget);
    expect(find.text('Cherry'), findsOneWidget);
  });

  testWidgets('uses custom itemBuilder', (tester) async {
    await tester.pumpWidget(buildList(
      items: [1, 2, 3],
      itemBuilder: (ctx, item, idx) =>
          Text('Item $idx: $item'),
    ),);
    expect(find.text('Item 0: 1'), findsOneWidget);
    expect(find.text('Item 2: 3'), findsOneWidget);
  });

  testWidgets('wraps in RefreshIndicator when onRefresh provided',
      (tester) async {
    await tester.pumpWidget(buildList(
      items: ['A'],
      onRefresh: () async {},
    ),);
    expect(find.byType(RefreshIndicator), findsOneWidget);
  });

  testWidgets('does not wrap in RefreshIndicator when onRefresh is null',
      (tester) async {
    await tester.pumpWidget(buildList(items: ['A']));
    expect(find.byType(RefreshIndicator), findsNothing);
  });

  testWidgets('shows bottom loader when isLoading with existing items',
      (tester) async {
    await tester.pumpWidget(buildList(
      items: ['A', 'B'],
      isLoading: true,
    ),);
    // Adapter: item list has items so shows bottom loader (total = items + 1)
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  group('KeepAliveItem', () {
    testWidgets('renders child', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: KeepAliveItem(child: Text('Kept alive')),
          ),
        ),
      );
      expect(find.text('Kept alive'), findsOneWidget);
    });
  });

  group('SectionedOptimizedList', () {
    testWidgets('renders section headers and items', (tester) async {
      final items = ['Acacia', 'Aloe', 'Baobab', 'Bamboo'];
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SectionedOptimizedList<String>(
              items: items,
              sectionKey: (item) => item[0],
              itemBuilder: (ctx, item, idx) => Text(item),
            ),
          ),
        ),
      );
      // Section headers: 'A', 'B'
      expect(find.text('A'), findsOneWidget);
      expect(find.text('B'), findsOneWidget);
      // Items
      expect(find.text('Acacia'), findsOneWidget);
      expect(find.text('Baobab'), findsOneWidget);
    });

    testWidgets('shows loading state when isLoading and items empty',
        (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SectionedOptimizedList<String>(
              items: const [],
              sectionKey: (item) => item[0],
              itemBuilder: (ctx, item, idx) => Text(item),
              isLoading: true,
            ),
          ),
        ),
      );
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  });
}
