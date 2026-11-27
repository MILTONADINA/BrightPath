// US-41.5 (AC BP-UX-SURFACE-AUTHORITY-AC-001, BP-UX-WORKFLOW-SURFACE-AC-001):
// the native projection of GET /me/capabilities admits only what the server
// lists as ADMITTED for the native surface, and every doubt fails closed.
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_parser.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:flutter_test/flutter_test.dart';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');
const _ctx = CapabilityContext(principal: _me, nowMs: 100, maxAgeMs: 1000);

Map<String, Object?> _page(
  List<Map<String, Object?>> items, {
  String state = 'ADMITTED',
  String surface = 'native',
  bool hasMore = false,
  bool complete = true,
  String? next,
}) =>
    {
      'release_state': state,
      'reason_code':
          state == 'ADMITTED' ? 'admitted' : 'release_authority_unavailable',
      'surface': surface,
      'items': items,
      'meta': {
        'limit': 100,
        'has_more': hasMore,
        'next_cursor': next,
        'complete': complete,
      },
    };

Map<String, Object?> _op(String id, [String state = 'ADMITTED']) =>
    {'operation_id': id, 'release_state': state, 'reason_code': 'admitted'};

CapabilityProjection _parse(List<Object?> pages) =>
    CapabilityProjectionParser.fromPages(
      pages,
      principal: _me,
      fetchedAtMs: 100,
    );

void main() {
  test('admitted native page is usable and lists only ADMITTED items', () {
    final p = _parse([
      _page([_op('A'), _op('B', 'DISABLED')]),
    ]);
    expect(p.usability(_ctx), CapabilityUsability.usable);
    expect(p.admits('A', _ctx), isTrue);
    expect(p.admits('B', _ctx), isFalse);
  });

  test('AUTHORITY_UNAVAILABLE admits nothing even if items are listed', () {
    final p = _parse([
      _page([_op('A')], state: 'AUTHORITY_UNAVAILABLE'),
    ]);
    expect(p.usability(_ctx), CapabilityUsability.authorityUnavailable);
    expect(p.admits('A', _ctx), isFalse);
  });

  test('a portal projection is never used on native', () {
    expect(
      _parse([
        _page([_op('A')], surface: 'portal'),
      ]).admits('A', _ctx),
      isFalse,
    );
  });

  test('incomplete or truncated reads are not rendered as whole', () {
    expect(
      _parse([
        _page([_op('A')], complete: false),
      ]).admits('A', _ctx),
      isFalse,
    );
    expect(
      _parse([
        _page([_op('A')], hasMore: true, next: 'A'),
      ]).admits('A', _ctx),
      isFalse,
    );
  });

  test('malformed input fails closed', () {
    for (final bad in <List<Object?>>[
      [],
      ['nope'],
      [
        {'release_state': 'ADMITTED'},
      ],
      [
        _page([
          {'operation_id': 7},
        ]),
      ],
      [
        _page([_op('A')], state: 'MAYBE'),
      ],
      [
        _page([_op('A')], hasMore: false),
        _page([_op('B')]),
      ],
    ]) {
      expect(_parse(bad).usability(_ctx), CapabilityUsability.unavailable);
    }
  });

  test('mixed release states across pages fail closed', () {
    final p = _parse([
      _page([_op('A')], hasMore: true, next: 'A'),
      _page([_op('B')], state: 'AUTHORITY_UNAVAILABLE'),
    ]);
    expect(p.usability(_ctx), CapabilityUsability.unavailable);
  });

  test('paged source follows keyset cursors and merges pages', () async {
    final pages = {
      null: _page([_op('A')], hasMore: true, next: 'A'),
      'A': _page([_op('B')]),
    };
    final source = PagedCapabilityProjectionSource(
      fetchPage: (after) async => pages[after],
      clockMs: () => 100,
    );
    final p = await source.load(_me);
    expect(p.admits('A', _ctx) && p.admits('B', _ctx), isTrue);
  });

  test('paged source fails closed on a repeated cursor or a thrown fetch',
      () async {
    final looping = PagedCapabilityProjectionSource(
      fetchPage: (_) async => _page([_op('A')], hasMore: true, next: 'A'),
      clockMs: () => 100,
    );
    expect((await looping.load(_me)).admits('A', _ctx), isFalse);
    final failing = PagedCapabilityProjectionSource(
      fetchPage: (_) async => throw StateError('offline'),
      clockMs: () => 100,
    );
    expect(
      (await failing.load(_me)).reasonCode,
      CapabilityReasonCodes.loadFailed,
    );
  });

  test('freshness is bounded and a backwards clock is stale', () {
    final p = _parse([
      _page([_op('A')]),
    ]);
    expect(
      p.admits(
        'A',
        const CapabilityContext(
          principal: _me,
          nowMs: 1101,
          maxAgeMs: 1000,
        ),
      ),
      isFalse,
    );
    expect(
      p.admits(
        'A',
        const CapabilityContext(principal: _me, nowMs: 99, maxAgeMs: 1000),
      ),
      isFalse,
    );
  });
}
