// Unit tests for SecurityApi against a fake ApiClient (no network, no
// platform channels — FakeSecureStorage backs the client):
//   - fetchRounds() and fetchTodayRounds() hit their dedicated endpoints
//   - rounds and incidents exhaust canonical `{ data, meta }` pages
//   - malformed bodies/rows fail rather than masquerading as an empty log
//   - fetchIncidents parses incidents
//   - createIncident POSTs the body verbatim to /security-ops/incidents

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/security/data/security_api.dart';

import '../../helpers/fake_secure_storage.dart';

/// Fake ApiClient recording every GET/POST and returning canned data.
class _FakeApiClient extends ApiClient {
  final List<String> getPaths = [];
  final List<Map<String, dynamic>?> getQueries = [];
  final List<({String path, dynamic data})> posts = [];
  final List<dynamic> getResponses = [];

  /// Returned as `response.data` for the next GET.
  dynamic nextGetData;

  _FakeApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getPaths.add(path);
    getQueries.add(queryParameters);
    final data = getResponses.isEmpty ? nextGetData : getResponses.removeAt(0);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      data: data as T?,
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

const _roundJson = <String, dynamic>{
  'id': 'round-1',
  'checkpoint': 'Main Gate',
  'round_time': '2026-06-10T07:30:00.000Z',
  'status': 'clear',
};

const _incidentJson = <String, dynamic>{
  'id': 'inc-1',
  'incident_type': 'Theft',
  'severity': 'high',
  'title': 'Stolen bike',
  'location': 'Parking Lot',
};

Map<String, dynamic> _page(
  List<dynamic> rows, {
  int page = 1,
  int? total,
}) =>
    <String, dynamic>{
      'success': true,
      'data': rows,
      'meta': <String, dynamic>{
        'total': total ?? rows.length,
        'page': page,
        'limit': 100,
      },
    };

void main() {
  late _FakeApiClient client;
  late SecurityApi api;

  setUp(() {
    client = _FakeApiClient();
    api = SecurityApi(client);
  });

  group('SecurityApi.fetchRounds', () {
    test('hits /security-ops/rounds with the maximum bounded page size',
        () async {
      client.nextGetData = _page([_roundJson]);

      final rounds = await api.fetchRounds();

      expect(client.getPaths, ['/security-ops/rounds']);
      expect(client.getQueries, [
        <String, dynamic>{'page': 1, 'limit': 100},
      ]);
      expect(rounds, hasLength(1));
      expect(rounds.single.id, 'round-1');
      expect(rounds.single.checkpoint, 'Main Gate');
      expect(rounds.single.status, 'clear');
    });

    test('requests and combines every authoritative rounds page', () async {
      final firstPage = [
        for (var i = 0; i < 100; i++)
          <String, dynamic>{'id': 'round-$i', 'checkpoint': 'Gate $i'},
      ];
      client.getResponses.addAll([
        _page(firstPage, total: 101),
        _page(
          [
            const <String, dynamic>{
              'id': 'round-100',
              'checkpoint': 'Reception',
            },
          ],
          page: 2,
          total: 101,
        ),
      ]);

      final rounds = await api.fetchRounds();

      expect(client.getPaths, [
        '/security-ops/rounds',
        '/security-ops/rounds',
      ]);
      expect(client.getQueries, [
        <String, dynamic>{'page': 1, 'limit': 100},
        <String, dynamic>{'page': 2, 'limit': 100},
      ]);
      expect(rounds, hasLength(101));
      expect(rounds.last.checkpoint, 'Reception');
    });

    test('non-list garbage is rejected instead of becoming an empty log',
        () async {
      client.nextGetData = <String, dynamic>{
        'success': true,
        'data': 'not-a-list',
        'meta': <String, dynamic>{'total': 0, 'page': 1, 'limit': 100},
      };
      await expectLater(api.fetchRounds(), throwsFormatException);

      client.nextGetData = 'totally wrong';
      await expectLater(api.fetchRounds(), throwsFormatException);

      client.nextGetData = null;
      await expectLater(api.fetchRounds(), throwsFormatException);
    });

    test('rejects a partial list containing malformed rows', () async {
      client.nextGetData = _page(<dynamic>[_roundJson, 'junk', 42, null]);

      await expectLater(api.fetchRounds(), throwsFormatException);
    });

    test('rejects metadata that would silently truncate the log', () async {
      client.nextGetData = _page([_roundJson], total: 101);

      await expectLater(api.fetchRounds(), throwsFormatException);
    });

    test('rejects a total that changes between offset pages', () async {
      final firstPage = [
        for (var i = 0; i < 100; i++)
          <String, dynamic>{'id': 'round-$i', 'checkpoint': 'Gate $i'},
      ];
      client.getResponses.addAll([
        _page(firstPage, total: 200),
        _page(
          [
            for (var i = 101; i < 200; i++)
              <String, dynamic>{'id': 'round-$i', 'checkpoint': 'Gate $i'},
          ],
          page: 2,
          total: 199,
        ),
      ]);

      await expectLater(api.fetchRounds(), throwsFormatException);
    });
  });

  group('SecurityApi.fetchTodayRounds', () {
    test('preserves the uncapped total when the preview is non-empty',
        () async {
      client.nextGetData = <String, dynamic>{
        'success': true,
        'data': [_roundJson],
        'meta': <String, dynamic>{
          'total': 201,
          'limit': 200,
          'hasMore': true,
        },
      };

      final summary = await api.fetchTodayRounds();

      expect(client.getPaths, ['/security-ops/rounds/today']);
      expect(summary.rounds, hasLength(1));
      expect(summary.rounds.single.id, 'round-1');
      expect(summary.total, 201);
      expect(summary.hasMore, isTrue);
      expect(summary.serverTotalAvailable, isTrue);
    });

    test('rejects a bare list instead of fabricating its length as total',
        () async {
      client.nextGetData = [_roundJson];

      await expectLater(
        api.fetchTodayRounds(),
        throwsA(isA<FormatException>()),
      );
    });
  });

  group('SecurityApi.fetchIncidents', () {
    test('hits /security-ops/incidents and parses the envelope', () async {
      client.nextGetData = _page([_incidentJson]);

      final incidents = await api.fetchIncidents();

      expect(client.getPaths, ['/security-ops/incidents']);
      expect(client.getQueries, [
        <String, dynamic>{'page': 1, 'limit': 100},
      ]);
      expect(incidents, hasLength(1));
      expect(incidents.single.id, 'inc-1');
      expect(incidents.single.incidentType, 'Theft');
      expect(incidents.single.severity, 'high');
      expect(incidents.single.title, 'Stolen bike');
    });

    test('requests and combines every authoritative incidents page', () async {
      final firstPage = [
        for (var i = 0; i < 100; i++)
          <String, dynamic>{
            'id': 'incident-$i',
            'incident_type': 'Other',
            'severity': 'low',
            'title': 'Incident $i',
          },
      ];
      client.getResponses.addAll([
        _page(firstPage, total: 101),
        _page(
          [
            _incidentJson,
          ],
          page: 2,
          total: 101,
        ),
      ]);

      final incidents = await api.fetchIncidents();

      expect(client.getQueries, [
        <String, dynamic>{'page': 1, 'limit': 100},
        <String, dynamic>{'page': 2, 'limit': 100},
      ]);
      expect(incidents, hasLength(101));
      expect(incidents.last.location, 'Parking Lot');
    });

    test('rejects a malformed incident page instead of showing empty',
        () async {
      client.nextGetData = <String, dynamic>{
        'success': true,
        'data': [_incidentJson],
      };

      await expectLater(api.fetchIncidents(), throwsFormatException);
    });
  });

  group('SecurityApi.createIncident', () {
    // A v4 UUID: 8-4-4-4-12 hex with version nibble 4 and variant 8/9/a/b.
    final uuidV4 = RegExp(
      r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    );

    test('POSTs the body to /security-ops/incidents with the field values',
        () async {
      const body = <String, dynamic>{
        'incident_type': 'Trespassing',
        'severity': 'medium',
        'title': 'Stranger on campus',
        'description': 'Unknown adult near dorms',
        'location': 'Dormitory Block',
      };

      await api.createIncident(body);

      expect(client.posts, hasLength(1));
      expect(client.posts.single.path, '/security-ops/incidents');
      final sent = client.posts.single.data as Map<String, dynamic>;
      // Every field the caller supplied is forwarded unchanged.
      for (final entry in body.entries) {
        expect(sent[entry.key], entry.value);
      }
      // tenant_id + officer_id are server-derived — never sent by the client.
      expect(sent.containsKey('tenant_id'), isFalse);
      expect(sent.containsKey('officer_id'), isFalse);
    });

    // The online create MUST carry an idempotency id so a lost-response-after-
    // commit retry on 3G dedupes server-side (the backend upserts on
    // CreateIncidentDto.id) instead of inserting a second incident. When the
    // caller supplies none, createIncident falls back to a minted v4 UUID.
    test('falls back to a minted v4 UUID id when the caller supplies none',
        () async {
      await api.createIncident(const <String, dynamic>{
        'incident_type': 'Theft',
        'severity': 'high',
        'title': 'Stolen laptop',
        'description': 'Taken from the lab',
        'location': 'Science Block',
      });

      final sent = client.posts.single.data as Map<String, dynamic>;
      expect(
        sent.containsKey('id'),
        isTrue,
        reason: 'client must send an idempotency id so the backend dedupes',
      );
      expect(sent['id'], isA<String>());
      expect(sent['id'] as String, matches(uuidV4));
    });

    // R19-06: the idempotency id is minted ONCE at the call site (the form holds
    // a stable _incidentId) and passed in the body. A re-tap after a lost-
    // response-after-commit re-sends the SAME id, so createIncident MUST forward
    // it UNCHANGED on every call (never re-mint) — otherwise the backend's id-
    // keyed upsert never matches the committed row and a duplicate is inserted.
    test('reuses a caller-supplied id across re-tap calls (no duplicate id)',
        () async {
      const fixedId = '11111111-1111-4111-8111-111111111111';
      final body = <String, dynamic>{
        'id': fixedId,
        'incident_type': 'Vandalism',
        'severity': 'low',
        'title': 'Graffiti',
        'description': 'Wall tag',
        'location': 'Gym',
      };

      // Two submissions of the SAME event (the user re-tapped Report).
      await api.createIncident(body);
      await api.createIncident(body);

      final first = (client.posts[0].data as Map<String, dynamic>)['id'];
      final second = (client.posts[1].data as Map<String, dynamic>)['id'];
      expect(first, fixedId);
      expect(
        second,
        fixedId,
        reason: 'a re-tap must re-send the SAME id so the backend dedupes',
      );
      expect(first, second);
    });

    test('honours a caller-supplied id so an explicit retry reuses it',
        () async {
      const fixedId = '22222222-2222-4222-8222-222222222222';

      await api.createIncident(const <String, dynamic>{
        'id': fixedId,
        'incident_type': 'Trespassing',
        'severity': 'medium',
        'title': 'Repeat report',
        'description': 'Same event resubmitted',
        'location': 'Main Gate',
      });

      final sent = client.posts.single.data as Map<String, dynamic>;
      expect(sent['id'], fixedId);
    });
  });
}
