import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../data/clinic_api.dart';
import '../models/clinic_visit.dart';

/// Read-side clinic API, wired from the shared [apiClientProvider].
final clinicApiProvider = Provider<ClinicApi>(
  (ref) => ClinicApi(ref.read(apiClientProvider)),
);

/// Today's clinic visits for the tenant. Graceful: any error (offline, 5xx,
/// endpoint unavailable) resolves to an empty list so the UI shows a calm
/// empty state instead of an error — NEVER fabricated data.
final todayClinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  try {
    return await ref.read(clinicApiProvider).fetchTodayVisits();
  } catch (e) {
    debugPrint('[Clinic] Failed to load today\'s visits: $e');
    return const <ClinicVisit>[];
  }
});

/// All recent clinic visits for the tenant. Same graceful-empty contract.
final clinicVisitsProvider =
    FutureProvider.autoDispose<List<ClinicVisit>>((ref) async {
  try {
    return await ref.read(clinicApiProvider).fetchVisits();
  } catch (e) {
    debugPrint('[Clinic] Failed to load visits: $e');
    return const <ClinicVisit>[];
  }
});
