// T5 (feature-41 FR-009/FR-010, NATIVE-NAV-AC-001): the native capability
// projection is read from `GET /me/capabilities?surface=native` through the
// authenticated NestJS ApiClient, keyset-paged and bounded, and every
// transport, parse or completeness failure admits nothing.
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../auth/native_custody_test_support.dart';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');
const _ctx = CapabilityContext(principal: _me, nowMs: 1000, maxAgeMs: 60000);

Map<String, Object?> _page(
  List<String> ids, {
  String state = 'ADMITTED',
  bool hasMore = false,
  bool complete = true,
  String? next,
}) => {
  'release_state': state,
  'reason_code':
      state == 'ADMITTED' ? 'admitted' : 'release_authority_unavailable',
  'surface': 'native',
  'items': [
    for (final id in ids)
      {'operation_id': id, 'release_state': 'ADMITTED', 'reason_code': 'ok'},
  ],
  'meta': {
    'limit': 100,
    'has_more': hasMore,
    'next_cursor': next,
    'complete': complete,
  },
};

ResponseBody _json(Object? body, [int status = 200]) => ResponseBody.fromString(
  jsonEncode(body),
  status,
  headers: {
    Headers.contentTypeHeader: [Headers.jsonContentType],
  },
);

class _RecordingAdapter implements HttpClientAdapter {
  _RecordingAdapter(this.respond);

  final ResponseBody Function(RequestOptions options) respond;
  final List<RequestOptions> requests = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    return respond(options);
  }
}

ApiClient _client(HttpClientAdapter adapter, {FakeSecureStorage? storage}) {
  final client = ApiClient(storage: storage ?? FakeSecureStorage());
  client.dio.httpClientAdapter = adapter;
  return client;
}

ApiCapabilityProjectionSource _source(
  HttpClientAdapter adapter, {
  int maxPages = 50,
}) => ApiCapabilityProjectionSource(
  client: _client(adapter),
  clockMs: () => 1000,
  maxPages: maxPages,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'feature-41 FR-009/FR-010 (NATIVE-NAV-AC-001): every keyset page is read '
    'from GET /me/capabilities?surface=native&limit=&after= and merged',
    () async {
      final adapter = _RecordingAdapter(
        (options) => options.queryParameters.containsKey('after')
            ? _json(_page(['OP_B']))
            : _json(_page(['OP_A'], hasMore: true, next: 'OP_A')),
      );
      final projection = await _source(adapter).load(_me);

      expect(projection.admits('OP_A', _ctx), isTrue);
      expect(projection.admits('OP_B', _ctx), isTrue);
      expect(adapter.requests, hasLength(2));

      final first = adapter.requests.first;
      expect(first.method, 'GET');
      expect(first.uri.path, endsWith('/me/capabilities'));
      expect(first.queryParameters, {
        'surface': 'native',
        'limit': 100,
      });
      expect(first.headers['X-BrightPath-Surface'], 'app-flutter');

      final second = adapter.requests.last;
      expect(second.queryParameters, {
        'surface': 'native',
        'limit': 100,
        'after': 'OP_A',
      });
    },
  );

  test(
    'NATIVE-NAV-AC-001: the read is authenticated by the one session '
    'authority and sends no cookie',
    () async {
      final storage = FakeSecureStorage();
      final authority = NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => null,
      )..adoptSession(custodySession('at-t5-bearer', 'rt-t5'));
      NativeSessionAuthority.installForTesting(storage, authority);
      final adapter = _RecordingAdapter((_) => _json(_page(['OP_A'])));
      final projection = await ApiCapabilityProjectionSource(
        client: _client(adapter, storage: storage),
        clockMs: () => 1000,
      ).load(_me);

      expect(projection.admits('OP_A', _ctx), isTrue);
      final request = adapter.requests.single;
      expect(request.headers['Authorization'], 'Bearer at-t5-bearer');
      expect(request.headers.containsKey('Cookie'), isFalse);
    },
  );

  test(
    'feature-41 FR-010: a repeated next_cursor stops the read and admits '
    'nothing',
    () async {
      final adapter = _RecordingAdapter(
        (_) => _json(_page(['OP_A'], hasMore: true, next: 'OP_A')),
      );
      final projection = await _source(adapter).load(_me);

      expect(projection.reasonCode, CapabilityReasonCodes.malformed);
      expect(projection.admittedOperationIds, isEmpty);
      expect(projection.usability(_ctx), CapabilityUsability.unavailable);
      expect(adapter.requests, hasLength(2));
    },
  );

  test('feature-41 FR-010: more than maxPages pages admit nothing', () async {
    var page = 0;
    final adapter = _RecordingAdapter(
      (_) => _json(
        _page(['OP_$page'], hasMore: true, next: 'OP_${++page}'),
      ),
    );
    final projection = await _source(adapter, maxPages: 2).load(_me);

    expect(projection.reasonCode, CapabilityReasonCodes.malformed);
    expect(projection.admittedOperationIds, isEmpty);
    expect(adapter.requests, hasLength(2));
  });

  test(
    'NATIVE-NAV-AC-001: a transport failure or a non-2xx answer admits nothing',
    () async {
      final offline = _RecordingAdapter((_) => throw StateError('offline'));
      expect(
        (await _source(offline).load(_me)).reasonCode,
        CapabilityReasonCodes.loadFailed,
      );

      final rejected = _RecordingAdapter((_) => _json({'error': 'nope'}, 503));
      final projection = await _source(rejected).load(_me);
      expect(projection.reasonCode, CapabilityReasonCodes.loadFailed);
      expect(projection.admittedOperationIds, isEmpty);
      expect(projection.usability(_ctx), CapabilityUsability.unavailable);
    },
  );

  test(
    'feature-41 FR-010: an incomplete or malformed page is never rendered as '
    'whole',
    () async {
      final incomplete = _RecordingAdapter(
        (_) => _json(_page(['OP_A'], complete: false)),
      );
      expect(
        (await _source(incomplete).load(_me)).admits('OP_A', _ctx),
        isFalse,
      );

      final malformed = _RecordingAdapter(
        (_) => _json({
          'release_state': 'ADMITTED',
          'reason_code': 'admitted',
          'surface': 'native',
          'meta': {'has_more': false, 'complete': true},
        }),
      );
      final projection = await _source(malformed).load(_me);
      expect(projection.reasonCode, CapabilityReasonCodes.malformed);
      expect(projection.admittedOperationIds, isEmpty);
    },
  );

  test(
    'feature-41 FR-009: the registered default source is the bounded '
    'ApiClient fetcher, not the unavailable stub',
    () async {
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(
            ApiClient(storage: FakeSecureStorage()),
          ),
        ],
      );
      addTearDown(container.dispose);

      final source = container.read(capabilityProjectionSourceProvider);
      expect(source, isA<ApiCapabilityProjectionSource>());
      expect(source, isNot(isA<MobileApiCapabilityProjectionSource>()));
    },
  );

  test(
    'feature-41 FR-009: a pageLimit outside 1..maxPageLimit is rejected at '
    'construction in every build, and a valid one is still sent',
    () async {
      final adapter = _RecordingAdapter((_) => _json(_page(['OP_A'])));
      final client = _client(adapter);

      final rejected = <int>[
        0,
        -1,
        ApiCapabilityProjectionSource.maxPageLimit + 1,
      ];
      for (final limit in rejected) {
        expect(
          () => ApiCapabilityProjectionSource(
            client: client,
            clockMs: () => 1000,
            pageLimit: limit,
          ),
          throwsArgumentError,
          reason: 'pageLimit $limit must fail at construction, not at the '
              'server or only under asserts',
        );
      }
      expect(adapter.requests, isEmpty);

      final bounded = await ApiCapabilityProjectionSource(
        client: client,
        clockMs: () => 1000,
        pageLimit: 10,
      ).load(_me);
      expect(bounded.admits('OP_A', _ctx), isTrue);
      expect(adapter.requests.single.queryParameters['limit'], 10);
    },
  );
}
