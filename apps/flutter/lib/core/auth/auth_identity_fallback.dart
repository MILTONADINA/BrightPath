import '../offline/offline_error.dart';

/// A complete cached identity may be restored only when the API was unreachable
/// before any live authority was observed. Once fresh roles/profile data has
/// arrived, restoring an older whole identity can resurrect revoked access.
bool mayRestoreCachedIdentity(
  Object error, {
  required bool liveAuthorityObserved,
}) =>
    !liveAuthorityObserved && isOfflineDioError(error);
