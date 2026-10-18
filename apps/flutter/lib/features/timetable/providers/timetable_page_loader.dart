import '../../../core/api/api_client.dart';

const _pageSize = 100;
const _materializationLimit = 5000;

final class _TimetablePage {
  final List<Map<String, dynamic>> rows;
  final int total;
  final bool hasMore;
  final String? nextCursor;

  const _TimetablePage({
    required this.rows,
    required this.total,
    required this.hasMore,
    required this.nextCursor,
  });
}

/// Exhausts the timetable cursor contract while retaining its authoritative
/// continuation metadata. Production wraps the controller's `{data, meta}`
/// once more in the global response envelope, so both wire layers are decoded
/// explicitly instead of treating the outer object as an empty list
/// (INV-TRUTH-004, INV-CONTRACT-004).
Future<List<Map<String, dynamic>>> loadAllTimetableEntries(
  ApiClient api,
) async {
  final rows = <Map<String, dynamic>>[];
  final rowIds = <String>{};
  final usedCursors = <String>{};
  String? after;
  int? expectedTotal;

  while (true) {
    final response = await api.get<dynamic>(
      '/timetables/entries',
      queryParameters: {
        'limit': _pageSize,
        if (after != null) 'after': after,
      },
    );
    final page = _decodeTimetablePage(response.data);
    if (page.total > _materializationLimit) {
      throw const FormatException(
        'Timetable exceeds the 5000-row snapshot ceiling',
      );
    }
    final total = expectedTotal ?? page.total;
    expectedTotal = total;
    if (page.total != total) {
      throw const FormatException('Timetable total changed while paging');
    }
    for (final row in page.rows) {
      final id = row['id'];
      if (id is! String || id.isEmpty || !rowIds.add(id)) {
        throw const FormatException('Timetable page made no unique progress');
      }
      rows.add(row);
    }
    if (rows.length > total || (page.hasMore && rows.length >= total)) {
      throw const FormatException('Invalid timetable continuation total');
    }
    if (!page.hasMore) {
      if (rows.length != total) {
        throw const FormatException('Incomplete timetable page sequence');
      }
      return rows;
    }
    final next = page.nextCursor;
    if (page.rows.isEmpty ||
        next == null ||
        next.isEmpty ||
        !usedCursors.add(next)) {
      throw const FormatException('Invalid timetable continuation');
    }
    after = next;
  }
}

_TimetablePage _decodeTimetablePage(dynamic body) {
  dynamic payload = body;
  for (var depth = 0; depth < 3; depth++) {
    if (payload is Map && payload['data'] is List) break;
    if (payload is Map && payload['data'] is Map) {
      payload = payload['data'];
      continue;
    }
    throw const FormatException('Invalid timetable page envelope');
  }
  if (payload is! Map || payload['data'] is! List || payload['meta'] is! Map) {
    throw const FormatException('Invalid timetable page contract');
  }
  final meta = payload['meta'] as Map;
  final total = meta['total'];
  final hasMore = meta['hasMore'];
  final nextCursor = meta['nextCursor'];
  if (total is! int ||
      total < 0 ||
      hasMore is! bool ||
      (nextCursor != null && nextCursor is! String)) {
    throw const FormatException('Invalid timetable page metadata');
  }
  return _TimetablePage(
    rows: (payload['data'] as List).cast<Map<String, dynamic>>(),
    total: total,
    hasMore: hasMore,
    nextCursor: nextCursor as String?,
  );
}

List<Map<String, dynamic>> requireCompleteTimetableSchedule(
  dynamic body,
  String scheduleName,
) {
  final rows = _unwrapScheduleRows(body);
  // These schedule endpoints have a hard take:100 and no paging contract. A
  // cap-sized list is not proof of completeness, so fail into the visible
  // error path instead of caching/rendering it as the whole week
  // (INV-TRUTH-004).
  if (rows.length >= _pageSize) {
    throw StateError('$scheduleName timetable response is incomplete');
  }
  return rows;
}

List<Map<String, dynamic>> _unwrapScheduleRows(dynamic body) {
  if (body is List) return body.cast<Map<String, dynamic>>();
  if (body is Map && body['data'] is List) {
    return (body['data'] as List).cast<Map<String, dynamic>>();
  }
  return const <Map<String, dynamic>>[];
}
