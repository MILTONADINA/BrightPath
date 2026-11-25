import '../api/api_client.dart';
import 'capability_projection.dart';
import 'capability_projection_parser.dart';

/// Port for obtaining the caller's native capability projection.
///
/// Implementations talk only to the authenticated NestJS transport
/// (`GET /me/capabilities?surface=native`); never to Supabase directly. A
/// failure must resolve to an unavailable projection, never to "everything".
abstract interface class CapabilityProjectionSource {
  Future<CapabilityProjection> load(CapabilityPrincipal principal);
}

/// Deny-by-default source: admits nothing, ever. Used where no transport is
/// configured (tests, previews, a build without the regenerated client).
class DenyAllCapabilityProjectionSource implements CapabilityProjectionSource {
  final String reasonCode;

  const DenyAllCapabilityProjectionSource({
    this.reasonCode = CapabilityReasonCodes.authorityUnavailable,
  });

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) =>
      Future.value(CapabilityProjection.unavailable(reasonCode));
}

/// Adapter stub for the generated `brightpath_mobile_api` projection.
///
/// The generated mobile client has no `GET /me/capabilities` operation yet
/// (it is regenerated from `backend/openapi.json` by the canonical scripts,
/// never hand-edited). Until then this adapter reports the client contract as
/// unavailable, so every gated destination stays absent. It is the documented
/// follow-up: once the canonical generator emits the operation, this adapter
/// replaces [ApiCapabilityProjectionSource] as the registered default.
class MobileApiCapabilityProjectionSource
    implements CapabilityProjectionSource {
  const MobileApiCapabilityProjectionSource();

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) =>
      Future.value(
        const CapabilityProjection.unavailable(
          CapabilityReasonCodes.clientContractUnavailable,
        ),
      );
}

/// Fetches one keyset page; [after] is the previous page's `next_cursor`.
typedef CapabilityPageFetcher = Future<Object?> Function(String? after);

/// Keyset-paging source over a page fetcher, for the regenerated client to
/// plug into. Bounded: a repeated cursor or more than [maxPages] pages yields
/// an unavailable projection instead of looping or truncating silently.
class PagedCapabilityProjectionSource implements CapabilityProjectionSource {
  final CapabilityPageFetcher fetchPage;
  final int Function() clockMs;
  final int maxPages;

  const PagedCapabilityProjectionSource({
    required this.fetchPage,
    required this.clockMs,
    this.maxPages = 50,
  });

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) async {
    final pages = <Object?>[];
    final seen = <String>{};
    String? after;
    try {
      while (pages.length < maxPages) {
        final page = await fetchPage(after);
        pages.add(page);
        if (page is! Map) break;
        final meta = page['meta'];
        if (meta is! Map || meta['has_more'] != true) break;
        final next = meta['next_cursor'];
        if (next is! String || next.isEmpty || !seen.add(next)) {
          return const CapabilityProjection.unavailable(
            CapabilityReasonCodes.malformed,
          );
        }
        after = next;
      }
    } catch (_) {
      return const CapabilityProjection.unavailable(
        CapabilityReasonCodes.loadFailed,
      );
    }
    final last = pages.isEmpty ? null : pages.last;
    if (last is Map &&
        last['meta'] is Map &&
        last['meta']['has_more'] == true) {
      // Page budget exhausted: an incomplete read is never rendered as whole.
      return const CapabilityProjection.unavailable(
        CapabilityReasonCodes.malformed,
      );
    }
    return CapabilityProjectionParser.fromPages(
      pages,
      principal: principal,
      fetchedAtMs: clockMs(),
    );
  }
}

/// Reads the caller's own projection from `GET /me/capabilities` on the
/// `native` surface through the authenticated NestJS [ApiClient]
/// (feature-41 FR-009/FR-010, `NATIVE-NAV-AC-001`).
///
/// Paging is bounded and keyset-based: `limit` is capped at the server's
/// maximum of 100 and `after` is the previous page's `next_cursor`. A repeated
/// cursor, more than [maxPages] pages, a transport failure, a non-2xx answer, a
/// malformed page or a last page that is not complete yields
/// [CapabilityProjection.unavailable] — never an "admit everything" fallback.
///
/// The generated `brightpath_mobile_api` projection still has no capabilities
/// operation, so this one wire contract is written here. It is not trusted
/// unchecked: `test/core/capabilities/capability_wire_contract_test.dart` reads
/// `backend/openapi.json` and fails when the path, the parameter names, the
/// `native` surface value or the page-size maximum drift.
class ApiCapabilityProjectionSource implements CapabilityProjectionSource {
  static const path = '/me/capabilities';
  static const surfaceParameter = 'surface';
  static const limitParameter = 'limit';
  static const afterParameter = 'after';

  /// Server-side maximum page size (`UxJourneysCapabilitiesQueryDto`).
  static const maxPageLimit = 100;

  final ApiClient client;
  final int Function() clockMs;
  final int pageLimit;
  final int maxPages;

  ApiCapabilityProjectionSource({
    required this.client,
    required this.clockMs,
    int pageLimit = maxPageLimit,
    this.maxPages = 50,
  }) : pageLimit = _checkedPageLimit(pageLimit);

  /// A limit outside the server's accepted range is a caller mistake, so it
  /// fails here in every build. Release builds strip `assert`, and a rejected
  /// query would otherwise just make every gated destination disappear.
  static int _checkedPageLimit(int value) {
    if (value < 1 || value > maxPageLimit) {
      throw ArgumentError.value(
        value,
        'pageLimit',
        'must be within 1..$maxPageLimit',
      );
    }
    return value;
  }

  @override
  Future<CapabilityProjection> load(CapabilityPrincipal principal) =>
      PagedCapabilityProjectionSource(
        fetchPage: _fetchPage,
        clockMs: clockMs,
        maxPages: maxPages,
      ).load(principal);

  /// One keyset page; [after] null asks for the first page.
  Future<Object?> _fetchPage(String? after) async {
    final response = await client.get<Object?>(
      path,
      queryParameters: <String, dynamic>{
        surfaceParameter: CapabilityProjectionParser.nativeSurface,
        limitParameter: pageLimit,
        if (after != null) afterParameter: after,
      },
    );
    final status = response.statusCode ?? 0;
    if (status < 200 || status >= 300) {
      throw StateError('capability projection read rejected ($status)');
    }
    return response.data;
  }
}
