import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/responsive/responsive_builder.dart';

/// Dashboard stats from GET /analytics/dashboard/stats
final dashboardStatsProvider =
    FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  final api = ref.read(apiClientProvider);
  final response = await api.get<dynamic>('/analytics/dashboard/stats');
  final data = response.data;
  if (data is Map<String, dynamic>) return data;
  if (data is Map) return Map<String, dynamic>.from(data);
  return {};
});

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
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              const Text('Failed to load dashboard'),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () => ref.invalidate(dashboardStatsProvider),
                child: const Text('Retry'),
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

// ── Dashboard stat cards ────────────────────────────────────────────────

class _StatCard {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const _StatCard({
    required this.title,
    required this.value,
    required this.icon,
    required this.color,
  });
}

List<_StatCard> _buildStats(Map<String, dynamic> stats) {
  return [
    _StatCard(
      title: 'Students',
      value: '${stats['totalStudents'] ?? 0}',
      icon: Icons.people,
      color: const Color(0xFF0066CC),
    ),
    _StatCard(
      title: 'Active',
      value: '${stats['activeStudents'] ?? 0}',
      icon: Icons.check_circle,
      color: const Color(0xFF2E7D32),
    ),
    _StatCard(
      title: 'Classes',
      value: '${stats['totalClasses'] ?? 0}',
      icon: Icons.class_,
      color: const Color(0xFFF57F17),
    ),
    _StatCard(
      title: 'Staff',
      value: '${stats['totalStaff'] ?? 0}',
      icon: Icons.badge,
      color: const Color(0xFFC62828),
    ),
    _StatCard(
      title: 'Attendance',
      value: '${stats['attendanceRate'] ?? 0}%',
      icon: Icons.event_available,
      color: const Color(0xFF6A1B9A),
    ),
    _StatCard(
      title: 'Collection',
      value: '${stats['collectionRate'] ?? 0}%',
      icon: Icons.payments,
      color: const Color(0xFF00695C),
    ),
    _StatCard(
      title: 'Invites',
      value: '${stats['pendingInvites'] ?? 0}',
      icon: Icons.mail,
      color: const Color(0xFF1565C0),
    ),
  ];
}

class _DashboardBody extends StatelessWidget {
  final int columns;
  final Map<String, dynamic> stats;

  const _DashboardBody({required this.columns, required this.stats});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final statCards = _buildStats(stats);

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
              return _StatCardWidget(stat: stat);
            },
          ),
        ],
      ),
    );
  }
}

class _StatCardWidget extends StatelessWidget {
  final _StatCard stat;

  const _StatCardWidget({required this.stat});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: stat.color.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(stat.icon, color: stat.color, size: 20),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  stat.value,
                  style: theme.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: stat.color,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  stat.title,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
