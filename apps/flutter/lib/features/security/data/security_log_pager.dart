const securityLogPageSize = 100;
const securityLogMaterializationLimit = 5000;

typedef SecurityLogPageFetch = Future<Object?> Function(int page, int limit);

final class SecurityDataPage {
  final List<Map<String, dynamic>> rows;
  final Map<dynamic, dynamic> meta;

  const SecurityDataPage({required this.rows, required this.meta});
}

/// Decodes the controller's canonical `{success,data:[...],meta:{...}}` page.
/// A legacy double envelope remains readable during rolling deployments.
SecurityDataPage decodeSecurityDataPage(
  Object? body, {
  required String responseName,
}) {
  if (body is! Map) {
    throw FormatException('$responseName is not a paginated response');
  }
  dynamic page = body;
  if (body.containsKey('success')) {
    if (body['success'] != true) {
      throw FormatException('$responseName was not successful');
    }
    if (body['data'] is Map) page = body['data'];
  }
  if (page is! Map || page['data'] is! List || page['meta'] is! Map) {
    throw FormatException('$responseName is not a paginated response');
  }
  final rows = <Map<String, dynamic>>[];
  for (final raw in page['data'] as List) {
    if (raw is! Map || !raw.keys.every((key) => key is String)) {
      throw FormatException('$responseName contains an invalid row');
    }
    rows.add(raw.cast<String, dynamic>());
  }
  return SecurityDataPage(
    rows: rows,
    meta: page['meta'] as Map,
  );
}

/// Exhausts a canonical security-log offset feed without presenting a bounded
/// first page as the complete audit history.
///
/// Every page must agree with the requested offset and the server's total. A
/// malformed or internally inconsistent 200 response is an error, because
/// treating it as an empty/final page would silently hide patrols or incidents.
Future<List<Map<String, dynamic>>> loadAllSecurityLogRows({
  required SecurityLogPageFetch fetchPage,
  required String responseName,
}) async {
  final rows = <Map<String, dynamic>>[];
  final ids = <String>{};
  var pageNumber = 1;
  int? expectedTotal;

  while (true) {
    final page = _decodeSecurityLogPage(
      await fetchPage(pageNumber, securityLogPageSize),
      responseName: responseName,
      requestedPage: pageNumber,
      requestedLimit: securityLogPageSize,
    );
    expectedTotal ??= page.total;
    if (page.total > securityLogMaterializationLimit) {
      throw FormatException(
        '$responseName exceeds the $securityLogMaterializationLimit-row snapshot ceiling',
      );
    }
    if (page.total != expectedTotal) {
      // Offset pagination cannot safely continue across a changing data set:
      // a delete/insert before page two can otherwise skip or duplicate a row.
      throw FormatException('$responseName total changed between pages');
    }
    for (final row in page.rows) {
      final id = row['id'];
      if (id is! String || id.trim().isEmpty || !ids.add(id)) {
        throw FormatException(
          '$responseName contains an invalid or duplicate id',
        );
      }
      rows.add(row);
    }
    if (!page.hasMore) return List.unmodifiable(rows);
    pageNumber++;
  }
}

class _SecurityLogPage {
  final List<Map<String, dynamic>> rows;
  final bool hasMore;
  final int total;

  const _SecurityLogPage(this.rows, this.hasMore, this.total);
}

_SecurityLogPage _decodeSecurityLogPage(
  Object? body, {
  required String responseName,
  required int requestedPage,
  required int requestedLimit,
}) {
  final decoded = decodeSecurityDataPage(body, responseName: responseName);
  final meta = decoded.meta;
  final total = meta['total'];
  final page = meta['page'];
  final limit = meta['limit'];
  if (total is! int ||
      total < 0 ||
      page != requestedPage ||
      limit != requestedLimit ||
      decoded.rows.length > requestedLimit) {
    throw FormatException('$responseName has invalid pagination metadata');
  }

  final rows = decoded.rows;

  final offset = (requestedPage - 1) * requestedLimit;
  final consumed = offset + rows.length;
  final hasMore = consumed < total;
  // A short intermediate page or a final page that disagrees with total is not
  // authoritative. Stopping there used to make missing rows look nonexistent.
  if (consumed > total ||
      hasMore && rows.length != requestedLimit ||
      !hasMore && consumed != total) {
    throw FormatException('$responseName page does not match its total');
  }
  return _SecurityLogPage(rows, hasMore, total);
}
