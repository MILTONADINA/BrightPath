import 'capability_projection.dart';

/// Parses keyset pages of `GET /me/capabilities?surface=native`
/// (`UxJourneysCapabilityProjectionDto`) into one [CapabilityProjection].
///
/// Any malformed page, a non-native surface, mixed release states, or a last
/// page that is not `complete` with `has_more == false` yields a projection
/// that admits nothing. Only items whose own `release_state` is `ADMITTED`
/// count. Unknown fields are ignored; nothing here grants authority.
abstract final class CapabilityProjectionParser {
  static const nativeSurface = 'native';

  static CapabilityProjection fromPages(
    List<Object?> pages, {
    required CapabilityPrincipal principal,
    required int fetchedAtMs,
  }) {
    if (pages.isEmpty) {
      return const CapabilityProjection.unavailable(
        CapabilityReasonCodes.malformed,
      );
    }
    String? releaseState;
    String? reasonCode;
    final admitted = <String>{};
    var complete = false;
    for (var i = 0; i < pages.length; i++) {
      final page = pages[i];
      if (page is! Map) return _malformed();
      final state = page['release_state'];
      final reason = page['reason_code'];
      if (state is! String || reason is! String) return _malformed();
      if (page['surface'] != nativeSurface) return _malformed();
      if (releaseState != null && state != releaseState) return _malformed();
      releaseState = state;
      reasonCode = reason;
      final items = page['items'];
      final meta = page['meta'];
      if (items is! List || meta is! Map) return _malformed();
      for (final item in items) {
        if (item is! Map) return _malformed();
        final id = item['operation_id'];
        if (id is! String || id.isEmpty) return _malformed();
        if (item['release_state'] == 'ADMITTED') admitted.add(id);
      }
      final isLast = i == pages.length - 1;
      final hasMore = meta['has_more'];
      final pageComplete = meta['complete'];
      if (hasMore is! bool || pageComplete is! bool) return _malformed();
      if (!isLast && !hasMore) return _malformed();
      if (isLast) complete = pageComplete && !hasMore;
    }
    final CapabilityReleaseState parsed;
    switch (releaseState) {
      case 'ADMITTED':
        parsed = CapabilityReleaseState.admitted;
      case 'AUTHORITY_UNAVAILABLE':
        parsed = CapabilityReleaseState.authorityUnavailable;
      default:
        return _malformed();
    }
    return CapabilityProjection.fetched(
      releaseState: parsed,
      reasonCode: reasonCode!,
      admittedOperationIds: admitted,
      complete: complete,
      principal: principal,
      fetchedAtMs: fetchedAtMs,
    );
  }

  static CapabilityProjection _malformed() =>
      const CapabilityProjection.unavailable(CapabilityReasonCodes.malformed);
}
