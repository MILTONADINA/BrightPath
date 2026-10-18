import '../../../core/api/api_client.dart';
import '../models/grade_scale.dart';
import 'grade_scale_cache.dart';
import 'grade_scale_failure.dart';
import 'grade_scale_response.dart';

Future<List<GradeScaleBand>?> loadGradeScaleOfflineFirst({
  required ApiClient api,
  required GradeScaleCache? cache,
  required bool isOnline,
  bool Function()? canWriteCache,
}) async {
  if (isOnline) {
    try {
      // /grading/scale/effective, NOT /grading/scale. The latter serves the
      // EDITOR row (grading_systems where system_type = 'letter'), while every
      // letter the server actually stamps on a grade comes from
      // loadGradeRanges(), which reads the `is_active + is_default` row. On a
      // tenant where those are two different rows the app lettered marks with a
      // different ladder than the one stored on those very marks. The effective
      // endpoint publishes the ladder the server itself uses, and it honours
      // the per-band is_active flag the same way this app does.
      final response = await api.get<dynamic>('/grading/scale/effective');
      // The controller returns a List, but the global response interceptor puts
      // it under `{success, data}`. Reading the outer map as a List silently
      // discarded a valid tenant scale and blocked grade saves on a fresh app.
      final effective = decodeGradeScaleResponse(response.data);
      if (canWriteCache?.call() ?? true) await cache?.write(effective);
      return effective;
    } catch (error, stackTrace) {
      if (!mayUseCachedGradeScale(error)) {
        Error.throwWithStackTrace(error, stackTrace);
      }
      // Only a genuine connectivity failure may use the last tenant scale.
    }
  }
  return cache?.read();
}
