import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/pending_read_model.dart';
import '../../../core/offline/sync_service.dart';
import '../data/clinic_api.dart';
import '../data/queued_clinic_visits.dart';
import '../models/clinic_visit.dart';

/// Read-side clinic API, wired from the shared [apiClientProvider].
final clinicApiProvider = Provider<ClinicApi>(
  (ref) => ClinicApi(ref.read(apiClientProvider)),
);

List<ClinicVisit> _queuedVisits(Ref ref) {
  final auth = ref.read(authProvider);
  final operations = ownedQueuedCreates(
    ref.read(syncQueueProvider),
    table: 'clinic_visits',
    tenantId: auth.tenantId,
    userId: auth.user?.id,
  );
  return queuedClinicVisits(operations);
}

/// Today's clinic visits for the tenant. Server rows are merged with durable,
/// owner-scoped queued visits; an API error retains those real local records.
final todayClinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  final queued = visitsForToday(_queuedVisits(ref));
  try {
    final server = await ref.read(clinicApiProvider).fetchTodayVisits();
    return mergeClinicVisits(server, queued);
  } catch (e) {
    debugPrint('[Clinic] Failed to load today\'s visits: $e');
    return queued;
  }
});

/// All recent clinic visits with the same queue-backed optimistic read model.
final clinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  final queued = _queuedVisits(ref);
  try {
    final server = await ref.read(clinicApiProvider).fetchVisits();
    return mergeClinicVisits(server, queued);
  } catch (e) {
    debugPrint('[Clinic] Failed to load visits: $e');
    return queued;
  }
});
