// Feature 31 / NATIVE_APP_ARCHITECTURE §4, §7 (NATIVE-NET-AC-001,
// NATIVE-NET-AC-002): a durable configured-session commit intent replays ONLY
// through the generated attendance commit operation, and only the generated
// committed-effect read naming this exact intent retires it. HTTP 201 alone,
// a lost reply or an unreadable confirmation is never reported as saved.
import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/configured_commit_replay.dart';
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/core/offline/sync_create_preflight.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/native_transport_session.dart';

const _tenant = '11111111-1111-4111-8111-111111111111';
const _teacher = '44444444-4444-4444-8444-444444444444';
const _policy = '55555555-5555-4555-8555-555555555555';
const _session = '77777777-7777-4777-8777-777777777777';
const _intent = '66666666-6666-4666-8666-666666666666';
const _other = '22222222-2222-4222-8222-222222222222';
const _a = '88888888-8888-4888-8888-888888888888';
const _b = '99999999-9999-4999-8999-999999999999';

SyncOperation _op() => attendanceConfiguredCommitOperation(
      sessionId: _session,
      intentId: _intent,
      baseRosterVersion: 3,
      policyVersionId: _policy,
      marks: const {_a: 'PRESENT', _b: 'ABSENT'},
      tenantId: _tenant,
      userId: _teacher,
    );

Map<String, Object?> _viewJson(String intentId) => {
      'pagination': 'LIVE_KEYSET',
      'commit_id': '33333333-3333-4333-8333-333333333333',
      'session_id': _session,
      'intent_id': intentId,
      'effect_id': 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'base_roster_version': 3,
      'policy_version_id': _policy,
      'entry_count': 2,
      'status': 'committed',
      'committed_at': '2026-11-22T08:00:00.000Z',
      'committed_by': {
        'person_id': 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        'display_name': 'Amina Otieno',
      },
      'marks': {
        'pagination': 'LIVE_KEYSET',
        'paging_mode': 'LIVE_KEYSET',
        'data': <Object?>[],
        'meta': {'limit': 1, 'hasMore': true, 'nextCursor': _a},
      },
    };

CommittedSessionViewDto _view(String intentId) =>
    standardSerializers.deserializeWith(
      CommittedSessionViewDto.serializer,
      _viewJson(intentId),
    )!;

DioException _dio({int? status, String? code}) => DioException(
      requestOptions: RequestOptions(path: '/x'),
      type: status == null
          ? DioExceptionType.connectionError
          : DioExceptionType.badResponse,
      response: status == null
          ? null
          : Response<dynamic>(
              requestOptions: RequestOptions(path: '/x'),
              statusCode: status,
              data: {
                'success': false,
                'error': {'code': code, 'message': 'm'},
              },
            ),
    );

class _FakePort implements ConfiguredCommitPort {
  final reads = <Object? Function()>[];
  Object? Function()? onCommit;
  final commits = <CommitConfiguredSessionDto>[];
  var readCount = 0;

  @override
  Future<void> commit(String sessionId, CommitConfiguredSessionDto dto) async {
    expect(sessionId, _session);
    commits.add(dto);
    onCommit?.call();
  }

  @override
  Future<CommittedSessionViewDto?> readCommitted(String sessionId) async {
    expect(sessionId, _session);
    final next = reads[readCount++];
    return next() as CommittedSessionViewDto?;
  }
}

void main() {
  group('configured commit replay through the generated contract', () {
    test('not yet committed: one generated POST, retired only by the read',
        () async {
      final port = _FakePort()
        ..reads.addAll([() => null, () => _view(_intent)]);
      final effect = await replayConfiguredCommit(port, _op());

      expect(effect, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
      final sent = port.commits.single;
      expect(sent.intentId, _intent);
      expect(sent.baseRosterVersion, 3);
      expect(sent.policyVersionId, _policy);
      expect(
        [for (final m in sent.marks) '${m.learnerId}:${m.status.name}'],
        ['$_a:PRESENT', '$_b:ABSENT'],
      );
    });

    test('lost reply already committed by this intent: reconciled, no resend',
        () async {
      final port = _FakePort()..reads.add(() => _view(_intent));
      final effect = await replayConfiguredCommit(port, _op());
      expect(effect, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
      expect(port.commits, isEmpty);
    });

    test('another intent committed the session: conflict, marks kept',
        () async {
      final port = _FakePort()..reads.add(() => _view(_other));
      await expectLater(
        replayConfiguredCommit(port, _op()),
        throwsA(isA<CreateReplayConflict>()),
      );
      expect(port.commits, isEmpty);
    });

    test('HTTP success without a committed read is indeterminate', () async {
      final port = _FakePort()..reads.addAll([() => null, () => null]);
      await expectLater(
        replayConfiguredCommit(port, _op()),
        throwsA(isA<ConfiguredCommitUnconfirmed>()),
      );
      expect(port.commits, hasLength(1));
    });

    test('confirmation read lost after sending is indeterminate', () async {
      final port = _FakePort()..reads.addAll([() => null, () => throw _dio()]);
      await expectLater(
        replayConfiguredCommit(port, _op()),
        throwsA(isA<ConfiguredCommitUnconfirmed>()),
      );
    });

    test('a refused or unreachable POST surfaces the transport failure',
        () async {
      final port = _FakePort()
        ..reads.add(() => null)
        ..onCommit = () => throw _dio(
              status: 409,
              code: 'ATTENDANCE_ROSTER_CONFLICT',
            );
      await expectLater(
        replayConfiguredCommit(port, _op()),
        throwsA(isA<DioException>()),
      );
      expect(port.readCount, 1);
    });

    test('a record that is not exactly the generated body is never sent',
        () async {
      final mutations = <void Function(SyncOperation)>[
        (op) => op.data['force'] = true,
        (op) => op.data['intent_id'] = _other,
        (op) => op.data['session_id'] = _other,
        (op) => op.data['base_roster_version'] = '3',
        (op) => op.data['marks'] = [
              {'learner_id': _a, 'status': 'present'},
            ],
        (op) => op.data['marks'] = <Object?>[],
      ];
      for (final mutate in mutations) {
        final op = _op();
        mutate(op);
        final port = _FakePort();
        await expectLater(
          replayConfiguredCommit(port, op),
          throwsA(isA<ConfiguredCommitRecordInvalid>()),
        );
        expect(port.readCount, 0);
        expect(port.commits, isEmpty);
      }
    });
  });

  group('ApiConfiguredCommitPort over the authenticated ApiClient', () {
    late _Adapter adapter;
    late ApiConfiguredCommitPort port;

    setUp(() {
      final storage = FakeSecureStorage();
      installTransportSession(storage, 'real-test-jwt');
      final client = ApiClient(storage: storage);
      adapter = _Adapter();
      client.dio.httpClientAdapter = adapter;
      port = ApiConfiguredCommitPort(client);
    });

    test('commit and read use the generated routes and bearer auth', () async {
      adapter.answer = (o) => o.method == 'POST'
          ? (201, '')
          : (200, jsonEncode({'success': true, 'data': _viewJson(_intent)}));
      await port.commit(_session, configuredCommitDtoOf(_op()));
      final view = await port.readCommitted(_session);

      final post = adapter.requests.first;
      expect(
        post.uri.path,
        '/api/v1/attendance/configured-sessions/$_session/commits',
      );
      expect(post.headers['Authorization'], 'Bearer real-test-jwt');
      expect((post.data as Map)['intent_id'], _intent);
      final get = adapter.requests.last;
      expect(get.method, 'GET');
      expect(
        get.uri.path,
        '/api/v1/attendance/configured-sessions/$_session/commit',
      );
      expect(view!.intentId, _intent);
    });

    test('only ATTENDANCE_COMMIT_NOT_FOUND means not committed', () async {
      String? code = commitNotFoundCode;
      adapter.answer = (_) => (
            404,
            jsonEncode({
              'success': false,
              'error': {'code': code, 'message': 'm'},
            }),
          );
      expect(await port.readCommitted(_session), isNull);
      code = 'ATTENDANCE_SESSION_NOT_FOUND';
      await expectLater(
        port.readCommitted(_session),
        throwsA(isA<DioException>()),
      );
    });
  });
}

class _Adapter implements HttpClientAdapter {
  final requests = <RequestOptions>[];
  late (int, String) Function(RequestOptions) answer;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final (status, body) = answer(options);
    return ResponseBody.fromBytes(
      utf8.encode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}
