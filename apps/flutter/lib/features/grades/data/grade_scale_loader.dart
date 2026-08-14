import '../../../core/api/api_client.dart';
import '../models/grade_scale.dart';
import 'grade_scale_cache.dart';

Future<List<GradeScaleBand>?> loadGradeScaleOfflineFirst({
  required ApiClient api,
  required GradeScaleCache? cache,
  required bool isOnline,
}) async {
  if (isOnline) {
    try {
      final response = await api.get<dynamic>('/grading/scale');
      final rawBands = response.data;
      // Older compatible deployments represented "no configured scale" as a
      // null 200 body; that has the same canonical meaning as today's `[]`.
      if (rawBands == null) {
        await cache?.write(defaultGradeScaleBands);
        return defaultGradeScaleBands;
      }
      if (rawBands is List) {
        final parsed = <GradeScaleBand>[];
        for (final raw in rawBands) {
          if (raw is! Map) continue;
          try {
            parsed.add(
              GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
            );
          } on FormatException {
            // A malformed non-empty server scale is not safe to replace with a
            // guessed default; fall through to the last known good cache.
          }
        }
        if (rawBands.isEmpty || parsed.isNotEmpty) {
          final List<GradeScaleBand> effective = parsed.isEmpty
              ? defaultGradeScaleBands
              : List<GradeScaleBand>.unmodifiable(parsed);
          await cache?.write(effective);
          return effective;
        }
      }
    } catch (_) {
      // A connectivity/parse failure may use the last tenant scale below.
    }
  }
  return cache?.read();
}
