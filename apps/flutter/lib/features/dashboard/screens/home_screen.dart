import 'package:flutter/material.dart';
import '../../../core/responsive/responsive_builder.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('BrightPath')),
      body: ResponsiveBuilder(
        mobile: (context) => const _DashboardBody(columns: 2),
        tablet: (context) => const _DashboardBody(columns: 3),
        desktop: (context) => const _DashboardBody(columns: 4),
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

const _mockStats = [
  _StatCard(title: 'Students', value: '1,248', icon: Icons.people, color: Color(0xFF0066CC)),
  _StatCard(title: 'Present Today', value: '1,103', icon: Icons.check_circle, color: Color(0xFF2E7D32)),
  _StatCard(title: 'Classes Today', value: '6', icon: Icons.class_, color: Color(0xFFF57F17)),
  _StatCard(title: 'Pending Grades', value: '3', icon: Icons.grade, color: Color(0xFFC62828)),
  _StatCard(title: 'Messages', value: '12', icon: Icons.message, color: Color(0xFF6A1B9A)),
  _StatCard(title: 'Assignments', value: '5', icon: Icons.assignment, color: Color(0xFF00695C)),
  _StatCard(title: 'Events Today', value: '2', icon: Icons.event, color: Color(0xFF1565C0)),
  _StatCard(title: 'Leave Requests', value: '1', icon: Icons.beach_access, color: Color(0xFFAD1457)),
];

class _DashboardBody extends StatelessWidget {
  final int columns;

  const _DashboardBody({required this.columns});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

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
                    Icon(Icons.school, size: 32, color: theme.colorScheme.primary),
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
            itemCount: _mockStats.length,
            itemBuilder: (context, index) {
              final stat = _mockStats[index];
              return _StatCardWidget(stat: stat);
            },
          ),

          const SizedBox(height: 24),

          // Today's summary — spans full width
          Text(
            "Today's Summary",
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),

          _TodaySummaryCard(columns: columns),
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
            Row(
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
                Icon(
                  Icons.trending_up,
                  size: 16,
                  color: theme.colorScheme.onSurfaceVariant.withValues(alpha: 0.5),
                ),
              ],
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

class _TodaySummaryCard extends StatelessWidget {
  final int columns;

  const _TodaySummaryCard({required this.columns});

  @override
  Widget build(BuildContext context) {
    final items = [
      (Icons.checklist, 'Class 3A — Attendance not marked', Colors.orange),
      (Icons.grade, '3 assessments waiting for grades', const Color(0xFF0066CC)),
      (Icons.message, '12 unread messages', const Color(0xFF6A1B9A)),
    ];

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: columns >= 3
            // On tablet/desktop show items in a row
            ? Row(
                children: items
                    .map((item) => Expanded(child: _SummaryItem(icon: item.$1, text: item.$2, color: item.$3)))
                    .toList(),
              )
            // On mobile stack them vertically
            : Column(
                children: items
                    .map((item) => _SummaryItem(icon: item.$1, text: item.$2, color: item.$3))
                    .toList(),
              ),
      ),
    );
  }
}

class _SummaryItem extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color color;

  const _SummaryItem({
    required this.icon,
    required this.text,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 4),
      child: Row(
        children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: theme.textTheme.bodySmall,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}
