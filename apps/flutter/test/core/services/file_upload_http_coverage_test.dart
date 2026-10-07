// test/core/services/file_upload_http_coverage_test.dart
//
// Coverage tests for FileUploadHttp — the low-level HTTP helpers behind the
// three-step upload protocol (request presigned URL → PUT to storage →
// confirm → fetch signed url).
//
// R63/R64: the protocol was realigned to the backend contract —
//   step 1 body {filename, mimeType, fileSize, category} → {uploadUrl, path}
//   step 3 body {path, category, ...}                    → {id}
//   step 3b GET /files/:id                               → {signedUrl}
//
// We drive the network-facing methods through a configurable fake ApiClient
// that either returns controlled Dio Responses or throws DioExceptions, so we
// exercise every success and failure branch deterministically.

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/services/file_upload_http.dart';
import 'package:brightpath/core/services/file_upload_http_read.dart';
import 'package:brightpath/core/services/file_upload_models.dart';

import '../../helpers/fake_secure_storage.dart';

/// Configurable fake ApiClient. For each verb you can supply a response body
/// (Map) to return as `response.data`, a DioException to throw, or a `null`
/// body to simulate `response.data == null`.
class _ConfigurableApiClient extends ApiClient {
  final Map<String, Map<String, dynamic>?> postBodies;
  final Map<String, Object> postErrors;
  final Map<String, Map<String, dynamic>?> getBodies;
  final Map<String, Object> getErrors;

  /// Records every call as (path, data) for assertions.
  final List<MapEntry<String, dynamic>> postCalls = [];
  final List<String> getCalls = [];

  _ConfigurableApiClient({
    this.postBodies = const {},
    this.postErrors = const {},
    this.getBodies = const {},
    this.getErrors = const {},
  }) : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    postCalls.add(MapEntry(path, data));
    final err = postErrors[path];
    if (err != null) throw err;
    if (!postBodies.containsKey(path)) {
      throw StateError('No fake POST configured for "$path"');
    }
    final body = postBodies[path];
    return Response<T>(
      data: body == null ? null : body as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getCalls.add(path);
    final err = getErrors[path];
    if (err != null) throw err;
    if (!getBodies.containsKey(path)) {
      throw StateError('No fake GET configured for "$path"');
    }
    final body = getBodies[path];
    return Response<T>(
      data: body == null ? null : body as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

DioException _dioError(String path, {String? message}) => DioException(
      requestOptions: RequestOptions(path: path),
      message: message ?? 'boom',
      type: DioExceptionType.connectionError,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // -------------------------------------------------------------------------
  // categoryForContext — maps freeform context to the backend FileCategory enum
  // -------------------------------------------------------------------------
  group('FileUploadHttp.categoryForContext', () {
    test('maps message/chat to chat_attachment', () {
      expect(FileUploadHttp.categoryForContext('message'), 'chat_attachment');
      expect(FileUploadHttp.categoryForContext('chat'), 'chat_attachment');
    });
    test('maps profile/avatar to avatar', () {
      expect(FileUploadHttp.categoryForContext('profile'), 'avatar');
      expect(FileUploadHttp.categoryForContext('avatar'), 'avatar');
    });
    test('maps assignment to assignment', () {
      expect(FileUploadHttp.categoryForContext('assignment'), 'assignment');
    });
    test('defaults unknown/null to document', () {
      expect(FileUploadHttp.categoryForContext(null), 'document');
      expect(FileUploadHttp.categoryForContext('whatever'), 'document');
    });
  });

  // -------------------------------------------------------------------------
  // confirmUpload — INV-STORAGE-005 identifier contract
  // -------------------------------------------------------------------------
  group('FileUploadHttp.confirmUpload identifiers', () {
    test('a legacy row confirms by path only, sending no reservationId',
        () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/confirm': {'id': 'legacy-file'},
        },
      );
      final http = FileUploadHttp(api);
      expect(
        await http.confirmUpload(path: 'tenant/legacy.jpg', category: 'avatar'),
        'legacy-file',
      );
      final sent = api.postCalls.single.value as Map<String, dynamic>;
      expect(sent['path'], 'tenant/legacy.jpg');
      expect(sent.containsKey('reservationId'), isFalse);
    });

    test('refuses both or neither identifier before any request', () async {
      final api = _ConfigurableApiClient(postBodies: {});
      final http = FileUploadHttp(api);
      expect(
        () => http.confirmUpload(
          reservationId: 'r',
          path: 'p',
          category: 'avatar',
        ),
        throwsA(isA<FileUploadException>()),
      );
      expect(
        () => http.confirmUpload(category: 'avatar'),
        throwsA(isA<FileUploadException>()),
      );
      expect(api.postCalls, isEmpty);
    });
  });

  // -------------------------------------------------------------------------
  // requestPresignedUrl — success branches
  // -------------------------------------------------------------------------
  group('FileUploadHttp.requestPresignedUrl', () {
    test('returns the inner `data` payload when wrapped', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/upload-url': {
            'data': {
              'reservationId': 'reservation-abc',
              'uploadUrl': 'https://storage.example.com/put',
              'extra': 'kept',
            },
          },
        },
      );
      final http = FileUploadHttp(api);

      final payload = await http.requestPresignedUrl(
        filename: 'photo.jpg',
        mimeType: 'image/jpeg',
        fileSize: 1024,
        category: 'avatar',
      );

      expect(payload['uploadUrl'], 'https://storage.example.com/put');
      expect(payload['reservationId'], 'reservation-abc');
      expect(payload['extra'], 'kept');
    });

    test('returns top-level body when there is no `data` wrapper', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/upload-url': {
            'reservationId': 'reservation-def',
            'uploadUrl': 'https://storage.example.com/put2',
          },
        },
      );
      final http = FileUploadHttp(api);

      final payload = await http.requestPresignedUrl(
        filename: 'doc.pdf',
        mimeType: 'application/pdf',
        fileSize: 2048,
        category: 'document',
      );

      expect(payload['uploadUrl'], 'https://storage.example.com/put2');
      expect(payload['reservationId'], 'reservation-def');
    });

    test('sends the exact RequestUploadUrlDto shape (no stray fields)',
        () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/upload-url': {'uploadUrl': 'u', 'reservationId': 'r'},
        },
      );
      final http = FileUploadHttp(api);

      await http.requestPresignedUrl(
        filename: 'a.png',
        mimeType: 'image/png',
        fileSize: 512,
        category: 'chat_attachment',
      );

      final sent = api.postCalls.single.value as Map<String, dynamic>;
      expect(sent['filename'], 'a.png');
      expect(sent['mimeType'], 'image/png');
      expect(sent['fileSize'], 512);
      expect(sent['category'], 'chat_attachment');
      // forbidNonWhitelisted on the backend — no legacy fields may be sent.
      expect(sent.containsKey('fileName'), isFalse);
      expect(sent.containsKey('context'), isFalse);
    });

    // -----------------------------------------------------------------------
    // requestPresignedUrl — failure branches
    // -----------------------------------------------------------------------
    test('throws when response body is null', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/upload-url': null,
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(
          filename: 'x',
          mimeType: 'image/png',
          fileSize: 1,
          category: 'avatar',
        ),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('Empty response'),
          ),
        ),
      );
    });

    test('throws when uploadUrl is missing', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/upload-url': {'reservationId': 'r-only'},
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(
          filename: 'x',
          mimeType: 'image/png',
          fileSize: 1,
          category: 'avatar',
        ),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('missing uploadUrl or reservationId'),
          ),
        ),
      );
    });

    test('throws when reservationId is missing', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/upload-url': {'uploadUrl': 'u-only'},
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(
          filename: 'x',
          mimeType: 'image/png',
          fileSize: 1,
          category: 'avatar',
        ),
        throwsA(isA<FileUploadException>()),
      );
    });

    test('wraps DioException into FileUploadException', () async {
      final api = _ConfigurableApiClient(
        postErrors: {
          '/files/upload-url':
              _dioError('/files/upload-url', message: 'timeout'),
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(
          filename: 'x',
          mimeType: 'image/png',
          fileSize: 1,
          category: 'avatar',
        ),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            allOf(contains('Failed to get upload URL'), contains('timeout')),
          ),
        ),
      );
    });
  });

  // -------------------------------------------------------------------------
  // confirmUpload — returns the created file id
  // -------------------------------------------------------------------------
  group('FileUploadHttp.confirmUpload', () {
    test('returns id from wrapped `data` payload and sends path+category',
        () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/confirm': {
            'data': {'id': 'file-123', 'path': 'p'},
          },
        },
      );
      final http = FileUploadHttp(api);

      final id = await http.confirmUpload(
        reservationId: 'reservation-abc',
        category: 'avatar',
      );
      expect(id, 'file-123');

      final sent = api.postCalls.single.value as Map<String, dynamic>;
      expect(sent['reservationId'], 'reservation-abc');
      expect(sent.containsKey('path'), isFalse);
      expect(sent['category'], 'avatar');
    });

    test('returns id from unwrapped top-level body', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/confirm': {'id': 'f2'},
        },
      );
      final http = FileUploadHttp(api);

      final id =
          await http.confirmUpload(reservationId: 'r', category: 'document');
      expect(id, 'f2');
    });

    test('throws when response body is null', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/confirm': null,
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.confirmUpload(reservationId: 'r', category: 'avatar'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('Empty response'),
          ),
        ),
      );
    });

    test('throws when id is missing', () async {
      final api = _ConfigurableApiClient(
        postBodies: {
          '/files/confirm': {'somethingElse': true},
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.confirmUpload(reservationId: 'r', category: 'avatar'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('missing id'),
          ),
        ),
      );
    });

    test('wraps DioException into FileUploadException', () async {
      final api = _ConfigurableApiClient(
        postErrors: {
          '/files/confirm': _dioError('/files/confirm', message: 'reset'),
        },
      );
      final http = FileUploadHttp(api);

      expect(
        () => http.confirmUpload(reservationId: 'r', category: 'avatar'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            allOf(contains('Failed to confirm upload'), contains('reset')),
          ),
        ),
      );
    });
  });

  // -------------------------------------------------------------------------
  // fetchSignedUrl — GET /files/:id
  // -------------------------------------------------------------------------
  group('FileUploadHttp.fetchSignedUrl', () {
    test('returns signedUrl from wrapped `data`', () async {
      final api = _ConfigurableApiClient(
        getBodies: {
          '/files/file-1': {
            'data': {'signedUrl': 'https://cdn.example.com/signed.jpg'},
          },
        },
      );
      final http = FileUploadHttp(api);
      expect(
        await http.fetchSignedUrl('file-1'),
        'https://cdn.example.com/signed.jpg',
      );
      expect(api.getCalls.single, '/files/file-1');
    });

    test('falls back to url when signedUrl absent', () async {
      final api = _ConfigurableApiClient(
        getBodies: {
          '/files/file-2': {'url': 'https://cdn.example.com/plain.png'},
        },
      );
      final http = FileUploadHttp(api);
      expect(
        await http.fetchSignedUrl('file-2'),
        'https://cdn.example.com/plain.png',
      );
    });

    test('returns empty string when neither url is present', () async {
      final api = _ConfigurableApiClient(
        getBodies: {
          '/files/file-3': {'id': 'file-3'},
        },
      );
      final http = FileUploadHttp(api);
      expect(await http.fetchSignedUrl('file-3'), '');
    });

    test('returns empty string when body is null', () async {
      final api = _ConfigurableApiClient(getBodies: {'/files/file-4': null});
      final http = FileUploadHttp(api);
      expect(await http.fetchSignedUrl('file-4'), '');
    });

    // INV-STORAGE-004: the read reports the ingest state; a URL exists only
    // for a usable file. Not-ready is retryable, rejected is terminal.
    test('returns the signed URL of a usable file', () async {
      final api = _ConfigurableApiClient(
        getBodies: {
          '/files/usable': {
            'data': {
              'ingestState': 'usable',
              'signedUrl': 'https://cdn.example.com/usable.jpg',
            },
          },
        },
      );
      expect(
        await FileUploadHttp(api).fetchSignedUrl('usable'),
        'https://cdn.example.com/usable.jpg',
      );
    });

    for (final state in ['quarantined', 'scan_pending']) {
      test('throws the retryable FileUploadNotReadyException while $state',
          () async {
        final api = _ConfigurableApiClient(
          getBodies: {
            '/files/pending': {
              'data': {'ingestState': state},
            },
          },
        );
        await expectLater(
          FileUploadHttp(api).fetchSignedUrl('pending'),
          throwsA(
            isA<FileUploadNotReadyException>().having(
              (e) => e,
              'is not terminal',
              isNot(isA<FileUploadNonRetryableException>()),
            ),
          ),
        );
      });
    }

    test('throws the terminal FileUploadRejectedException for a rejected file',
        () async {
      final api = _ConfigurableApiClient(
        getBodies: {
          '/files/rejected': {
            'data': {'ingestState': 'rejected'},
          },
        },
      );
      await expectLater(
        FileUploadHttp(api).fetchSignedUrl('rejected'),
        throwsA(isA<FileUploadNonRetryableException>()),
      );
    });

    test('wraps DioException into FileUploadException', () async {
      final api = _ConfigurableApiClient(
        getErrors: {
          '/files/file-5': _dioError('/files/file-5', message: 'gone'),
        },
      );
      final http = FileUploadHttp(api);
      expect(
        () => http.fetchSignedUrl('file-5'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            allOf(contains('Failed to fetch file url'), contains('gone')),
          ),
        ),
      );
    });
  });

  // -------------------------------------------------------------------------
  // detectMime
  // -------------------------------------------------------------------------
  group('FileUploadHttp.detectMime', () {
    final api = _ConfigurableApiClient();
    final http = FileUploadHttp(api);

    test('detects a known extension', () {
      expect(http.detectMime(File('photo.png')), 'image/png');
    });

    test('detects jpeg', () {
      expect(http.detectMime(File('/some/dir/pic.jpg')), 'image/jpeg');
    });

    test('detects pdf', () {
      expect(http.detectMime(File('report.pdf')), 'application/pdf');
    });

    test('falls back to octet-stream for unknown extensions', () {
      expect(
        http.detectMime(File('mystery.zzzz')),
        'application/octet-stream',
      );
    });

    test('falls back to octet-stream for files without extension', () {
      expect(http.detectMime(File('README')), 'application/octet-stream');
    });
  });

  // -------------------------------------------------------------------------
  // Construction
  // -------------------------------------------------------------------------
  group('FileUploadHttp construction', () {
    test('holds the supplied ApiClient', () {
      final api = _ConfigurableApiClient();
      final http = FileUploadHttp(api);
      expect(http.apiClient, same(api));
    });
  });
}
