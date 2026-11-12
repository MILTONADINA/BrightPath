import '../../../core/api/api_client.dart';
import '../timetable_freshness.dart';

/// `GET /timetables/current` (FR-013): the projection of the ONE currently
/// published (or superseding) version, with version id, school timezone,
/// observation time, freshness and the pointer-version resync signal. It
/// replaces the legacy `/timetables/entries`, `/timetables/teacher/:id/schedule`
/// and `/timetables/class/:id/schedule` feeds.
const timetableCurrentPath = '/timetables/current';

const _pageSize = 100;

/// 50 pages of 100: the same 5000-slot snapshot ceiling the legacy feed had.
const _maxPages = 50;

/// One complete, single-version read of the current timetable.
class TimetableCurrentView {
  const TimetableCurrentView({
    required this.freshness,
    required this.rows,
    required this.resyncRequired,
    required this.pointerVersion,
  });

  final TimetableFreshness freshness;

  /// Every slot of the version, normalised by [timetableSlotRow].
  final List<Map<String, dynamic>> rows;

  /// The server saw a cursor gap (`resync.required`, reason `cursor_gap`).
  final bool resyncRequired;

  /// Publication pointer version this read was taken at (the next cursor).
  final int? pointerVersion;
}

/// Read every page of the current version.
///
/// [sincePointerVersion] is the cached pull cursor, sent on the first page so
/// the server can report a gap; [cacheObservedAt] lets it label an expired
/// cache. A version or pointer change between pages, a repeated or
/// non-advancing cursor, a non-published version or more than the snapshot
/// ceiling all fail the whole read: a partial or mixed projection is never
/// returned, cached or rendered.
Future<TimetableCurrentView> loadCurrentTimetable(
  ApiClient api, {
  required String scope,
  int? sincePointerVersion,
  DateTime? cacheObservedAt,
}) async {
  final rows = <Map<String, dynamic>>[];
  final seenSlots = <int>{};
  TimetableFreshness? first;
  int? cursor;
  for (var page = 0; page < _maxPages; page++) {
    final response = await api.get<dynamic>(
      timetableCurrentPath,
      queryParameters: <String, dynamic>{
        'scope': scope,
        'limit': _pageSize,
        if (cursor != null) 'cursor': cursor,
        if (page == 0 && sincePointerVersion != null)
          'since_pointer_version': sincePointerVersion,
        if (page == 0 && cacheObservedAt != null)
          'cache_observed_at': cacheObservedAt.toUtc().toIso8601String(),
      },
    );
    final view = unwrapTimetableView(response.data);
    final freshness = TimetableFreshness.fromView(view);
    if (first == null) {
      first = freshness;
    } else if (freshness.versionId != first.versionId ||
        freshness.pointerVersion != first.pointerVersion) {
      throw const FormatException('Timetable version changed while paging');
    }
    final slots = view['slots'];
    if (slots is! List) {
      throw const FormatException('Invalid timetable slots');
    }
    for (final slot in slots) {
      if (slot is! Map<String, dynamic>) {
        throw const FormatException('Invalid timetable slot');
      }
      final row = timetableSlotRow(slot, freshness.versionId);
      if (!seenSlots.add(row['slot_no'] as int)) {
        throw const FormatException('Timetable page made no unique progress');
      }
      rows.add(row);
    }
    final meta = view['meta'];
    if (meta is! Map || meta['hasMore'] is! bool) {
      throw const FormatException('Invalid timetable page metadata');
    }
    if (meta['hasMore'] != true) {
      return TimetableCurrentView(
        freshness: first,
        rows: rows,
        resyncRequired: first.resyncRequired,
        pointerVersion: first.pointerVersion,
      );
    }
    final next = meta['nextCursor'];
    if (next is! int || (cursor != null && next <= cursor) || slots.isEmpty) {
      throw const FormatException('Invalid timetable continuation');
    }
    cursor = next;
  }
  throw const FormatException(
    'Timetable exceeds the 5000-slot snapshot ceiling',
  );
}

/// Decode the global `{success, data, meta}` envelope (or a bare view) and
/// refuse anything that is not the published version: a draft, validated,
/// superseded or withdrawn version is never presented as current (FR-016).
Map<String, dynamic> unwrapTimetableView(dynamic body) {
  dynamic payload = body;
  if (payload is Map && payload['version'] is! Map && payload['data'] is Map) {
    payload = payload['data'];
  }
  if (payload is! Map<String, dynamic> ||
      payload['version'] is! Map<String, dynamic> ||
      payload['freshness'] is! Map<String, dynamic>) {
    throw const FormatException('Invalid timetable view envelope');
  }
  final version = payload['version'] as Map<String, dynamic>;
  if (version['state'] != 'published') {
    throw const FormatException('Timetable view is not a published version');
  }
  return payload;
}

/// Normalise one school-local slot of the view into the row shape the screen
/// and the teacher dashboard already read (`id`, `day_of_week`, `start_time`,
/// `end_time`), keeping every original field. `local_day` is 1..7 (Mon..Sun)
/// and `local_start`/`local_end` are school-local "HH:mm" wall-clock values,
/// so the device timezone never shifts them.
Map<String, dynamic> timetableSlotRow(
  Map<String, dynamic> slot,
  String versionId,
) {
  final slotNo = slot['slot_no'];
  if (slotNo is! int) {
    throw const FormatException('Timetable slot without a slot number');
  }
  return <String, dynamic>{
    ...slot,
    'id': '$versionId:$slotNo',
    'version_id': versionId,
    'day_of_week': slot['local_day'],
    'start_time': slot['local_start'],
    'end_time': slot['local_end'],
  };
}
