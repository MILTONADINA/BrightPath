import '../../../core/offline/offline_error.dart';

/// Cached grading rules are authoritative only while the API is unreachable.
/// An HTTP response or malformed payload means the live authority rejected the
/// read; hiding that behind stale bands can write the wrong letter grade.
bool mayUseCachedGradeScale(Object error) => isOfflineDioError(error);
