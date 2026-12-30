import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/time/tenant_clock.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../data/security_error_code.dart';
import '../models/round_assignment.dart';
import '../providers/round_providers.dart';
import '../widgets/security_outage_panel.dart';

/// Feature 33 copy for the rounds screens. No string claims completion.
class RoundsCopy {
  static const title = "Today's Rounds";
  static const empty =
      "No rounds assigned today. Follow the school's manual patrol procedure.";
  static const denied = 'You do not have access';
  static const loadFailed =
      'Rounds could not be loaded. Follow the manual procedure and try again.';
}

/// Today's Rounds (US-33.2): the guard's OWN assignments whose window covers
/// today. Nothing here reads visitor identities or incident evidence (FR-007).
class TodaysRoundsScreen extends ConsumerWidget {
  const TodaysRoundsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final assignments = ref.watch(roundAssignmentsProvider);
    return Scaffold(
      appBar: AppBar(title: const Text(RoundsCopy.title)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(roundAssignmentsProvider.future),
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const SecurityOutagePanel(),
            ...assignments.when<List<Widget>>(
              loading: () => const [
                Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(
                    child: CircularProgressIndicator(
                      semanticsLabel: 'Loading rounds',
                    ),
                  ),
                ),
              ],
              error: (error, _) => [_ErrorState(error: error)],
              data: (rows) => _rows(context, ref, rows),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _rows(
    BuildContext context,
    WidgetRef ref,
    List<RoundAssignment> rows,
  ) {
    final clock = ref.watch(tenantClockProvider);
    final today = todaysAssignments(rows, clock);
    if (today.isEmpty) {
      return const [
        Padding(padding: EdgeInsets.all(24), child: Text(RoundsCopy.empty)),
      ];
    }
    final localizations = MaterialLocalizations.of(context);
    return [
      for (final a in today)
        Card(
          child: ListTile(
            minVerticalPadding: 12,
            leading: const Icon(Icons.directions_walk),
            title: Text(
              'Round window ${localizations.formatTimeOfDay(TimeOfDay.fromDateTime(clock.localize(a.windowStart)))}'
              ' - ${localizations.formatTimeOfDay(TimeOfDay.fromDateTime(clock.localize(a.windowEnd)))}',
            ),
            subtitle: Text(
              '${a.requiredCheckpoints.length} required checkpoints',
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => context.push('/security/rounds/${a.roundId}'),
          ),
        ),
    ];
  }
}

/// Assignments whose window overlaps the tenant's current school day. Days
/// are compared in the tenant timezone, never the phone's.
List<RoundAssignment> todaysAssignments(
  List<RoundAssignment> rows,
  TenantClock clock,
) {
  final now = clock.now;
  bool sameDay(DateTime instant) {
    final local = clock.localize(instant);
    return local.year == now.year &&
        local.month == now.month &&
        local.day == now.day;
  }

  return [
    for (final a in rows)
      if (sameDay(a.windowStart) ||
          sameDay(a.windowEnd) ||
          (a.windowStart.isBefore(now) && a.windowEnd.isAfter(now)))
        a,
  ]..sort((x, y) => x.windowStart.compareTo(y.windowStart));
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.error});

  final Object error;

  @override
  Widget build(BuildContext context) {
    final api = SecurityApiError.from(error);
    final denied = api?.status == 403 || api?.status == 404;
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Text(denied ? RoundsCopy.denied : RoundsCopy.loadFailed),
    );
  }
}
