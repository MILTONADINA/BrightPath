import '../models/clinic_visit.dart';

/// One backend clinic page plus the metadata needed to decide cache authority.
class ClinicVisitPage {
  final List<ClinicVisit> data;
  final int? total;
  final int? page;
  final int? limit;
  final bool? hasMore;
  final bool hasAuthoritativeMetadata;
  final String? snapshotVersion;

  const ClinicVisitPage({
    required this.data,
    required this.total,
    required this.page,
    required this.limit,
    required this.hasMore,
    required this.hasAuthoritativeMetadata,
    this.snapshotVersion,
  });

  bool get canFetchNextPage =>
      hasAuthoritativeMetadata && hasMore == true && data.isNotEmpty;

  bool completesSnapshot(int uniqueRowCount) =>
      hasAuthoritativeMetadata && hasMore == false && total == uniqueRowCount;

  factory ClinicVisitPage.fromBody(
    dynamic body, {
    required int requestedPage,
    required int requestedLimit,
  }) {
    final envelope = _pageEnvelope(body);
    final rawRows = envelope.rows;
    final rows = <ClinicVisit>[];
    for (final raw in rawRows) {
      if (raw is! Map<String, dynamic>) {
        throw const FormatException('invalid clinic visit row');
      }
      final visit = ClinicVisit.fromJson(raw);
      if (visit.id.isEmpty) {
        throw const FormatException('clinic visit row has no id');
      }
      rows.add(visit);
    }

    final meta = envelope.meta;
    final total = meta?['total'];
    final page = meta?['page'];
    final limit = meta?['limit'];
    final hasMore = meta?['hasMore'];
    final snapshotVersion = meta?['snapshotVersion'];
    final typedMeta = total is int &&
        page is int &&
        limit is int &&
        hasMore is bool &&
        total >= 0 &&
        page == requestedPage &&
        limit == requestedLimit &&
        limit > 0 &&
        limit <= 100 &&
        rows.length <= limit &&
        hasMore == (page * limit < total);

    return ClinicVisitPage(
      data: rows,
      total: total is int ? total : null,
      page: page is int ? page : null,
      limit: limit is int ? limit : null,
      hasMore: hasMore is bool ? hasMore : null,
      hasAuthoritativeMetadata: typedMeta,
      snapshotVersion: snapshotVersion is String &&
              RegExp(r'^[a-f0-9]{64}$').hasMatch(snapshotVersion)
          ? snapshotVersion
          : null,
    );
  }
}

({List<dynamic> rows, Map<dynamic, dynamic>? meta}) _pageEnvelope(
  dynamic body,
) {
  if (body is List) return (rows: body, meta: null);
  if (body is! Map) {
    throw const FormatException('invalid clinic visits response');
  }
  if (body['data'] is List) {
    return (
      rows: body['data'] as List,
      meta: body['meta'] is Map ? body['meta'] as Map : null,
    );
  }
  final nested = body['data'];
  if (nested is Map && nested['data'] is List) {
    return (
      rows: nested['data'] as List,
      meta: nested['meta'] is Map ? nested['meta'] as Map : null,
    );
  }
  throw const FormatException('clinic visits response has no data list');
}
