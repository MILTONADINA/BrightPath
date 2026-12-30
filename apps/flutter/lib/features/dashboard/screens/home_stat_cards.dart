import 'package:material_ui/material_ui.dart';

/// One stat tile on the management dashboard.
class HomeStat {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const HomeStat({
    required this.title,
    required this.value,
    required this.icon,
    required this.color,
  });
}

/// Maps the GET /analytics/dashboard/stats payload to the dashboard tiles.
List<HomeStat> buildHomeStats(Map<String, dynamic> stats) {
  return [
    HomeStat(
      title: 'Students',
      value: '${stats['totalStudents'] ?? 0}',
      icon: Icons.people,
      color: const Color(0xFF0066CC),
    ),
    HomeStat(
      title: 'Active',
      value: '${stats['activeStudents'] ?? 0}',
      icon: Icons.check_circle,
      color: const Color(0xFF2E7D32),
    ),
    HomeStat(
      title: 'Classes',
      value: '${stats['totalClasses'] ?? 0}',
      icon: Icons.class_,
      color: const Color(0xFFF57F17),
    ),
    HomeStat(
      title: 'Staff',
      value: '${stats['totalStaff'] ?? 0}',
      icon: Icons.badge,
      color: const Color(0xFFC62828),
    ),
    if (stats['attendanceRate'] != null)
      HomeStat(
        title: 'Attendance',
        value: '${stats['attendanceRate']}%',
        icon: Icons.event_available,
        color: const Color(0xFF6A1B9A),
      ),
    // The backend omits collectionRate for callers without a finance-capable
    // role — rendering "0%" for them looked like a real (alarming) figure.
    // Only show the tile when the value is actually present.
    if (stats['collectionRate'] != null)
      HomeStat(
        title: 'Collection',
        value: '${stats['collectionRate']}%',
        icon: Icons.payments,
        color: const Color(0xFF00695C),
      ),
    HomeStat(
      title: 'Invites',
      value: '${stats['pendingInvites'] ?? 0}',
      icon: Icons.mail,
      color: const Color(0xFF1565C0),
    ),
  ];
}

/// A single stat card: tinted icon chip above the value + title.
class HomeStatCard extends StatelessWidget {
  final HomeStat stat;

  const HomeStatCard({super.key, required this.stat});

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
