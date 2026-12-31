import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/responsive/responsive_builder.dart';
import '../../offline/presentation/widgets/offline_entry_tile.dart';
import '../providers/dashboard_stats_decoder.dart';
import 'home_stat_cards.dart';

/// Dashboard stats from GET /analytics/dashboard/stats
final dashboardStatsProvider = FutureProvider.autoDispose<Map<String, dynamic>>(
  (ref) async {
    final api = ref.read(apiClientProvider);
    final response = await api.get<dynamic>('/analytics/dashboard/stats');
    return decodeDashboardStats(response.data);
  },
);

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statsAsync = ref.watch(dashboardStatsProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('BrightPath')),
      body: statsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.error_outline,
                size: 48,
                color: Theme.of(context).colorScheme.error,
              ),
              const SizedBox(height: 16),
              const Text('Failed to load dashboard'),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () => ref.invalidate(dashboardStatsProvider),
                child: const Text('Retry'),
              ),
              // A failed read is what happens with no connection: saved work
              // on this device stays reachable.
              const Padding(
                padding: EdgeInsets.all(16),
                child: OfflineEntryTile(),
              ),
            ],
          ),
        ),
        data: (stats) => ResponsiveBuilder(
          mobile: (context) => _DashboardBody(columns: 2, stats: stats),
          tablet: (context) => _DashboardBody(columns: 3, stats: stats),
          desktop: (context) => _DashboardBody(columns: 4, stats: stats),
        ),
      ),
    );
  }
}

class _DashboardBody extends StatelessWidget {
  final int columns;
  final Map<String, dynamic> stats;

  const _DashboardBody({required this.columns, required this.stats});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final statCards = buildHomeStats(stats);

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Welcome header
          Padding(
            padding: const EdgeInsets.only(bottom: 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.school,
                      size: 32,
                      color: theme.colorScheme.primary,
                    ),
                    const SizedBox(width: 12),
                    Text(
                      'Welcome to BrightPath',
                      style: theme.textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  'Your daily dashboard',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),

          // Stats grid
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: columns,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: columns >= 4 ? 1.6 : 1.4,
            ),
            itemCount: statCards.length,
            itemBuilder: (context, index) {
              final stat = statCards[index];
              return HomeStatCard(stat: stat);
            },
          ),
          const SizedBox(height: 12),
          const OfflineEntryTile(),
        ],
      ),
    );
  }
}
