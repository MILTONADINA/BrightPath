import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../data/transport_copy.dart';
import '../providers/transport_providers.dart';
import '../widgets/transport_manual_procedure_panel.dart';

/// Today's trips for the operator. Route: /transport/trips.
class TransportTripsScreen extends ConsumerWidget {
  const TransportTripsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final trips = ref.watch(transportTodayTripsProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Trips today'),
        actions: const [TransportManualProcedureAction()],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(transportTodayTripsProvider.future),
        child: ListView(
          padding: const EdgeInsets.all(12),
          children: trips.when<List<Widget>>(
            loading: () => const [
              LinearProgressIndicator(semanticsLabel: 'Loading trips'),
            ],
            error: (_, __) => const [TransportManualProcedurePanel()],
            data: (rows) => rows.isEmpty
                ? const [
                    Padding(
                      padding: EdgeInsets.all(16),
                      child: Text(TransportCopy.noTripsToday),
                    ),
                  ]
                : [
                    for (final trip in rows)
                      ListTile(
                        minVerticalPadding: 12,
                        leading: const Icon(Icons.directions_bus_outlined),
                        title: Text(trip.purpose ?? 'Trip'),
                        subtitle: Text(
                          [trip.departureTime, trip.status]
                              .whereType<String>()
                              .where((s) => s.isNotEmpty)
                              .join(' · '),
                        ),
                        onTap: () =>
                            context.push('/transport/trips/${trip.id}'),
                      ),
                  ],
          ),
        ),
      ),
    );
  }
}
