// test/core/services/file_upload_http_coverage_test.dart
//
// Coverage tests for FileUploadHttp — the low-level HTTP helpers behind the
// three-step upload protocol (request presigned URL → PUT to storage →
// confirm).
//
// We drive the network-facing methods (requestPresignedUrl, confirmUpload)
// through a configurable fake ApiClient that either returns controlled
// Dio Responses or throws DioExceptions, so we can exercise every success
// and failure branch deterministically without touching the real network.
//
// putToStorage() is intentionally NOT exercised against the live static
// _storageDio (it would open a real socket); we only assert mime detection
// and the public model/exception surface that surrounds it.

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/services/file_upload_http.dart';
import 'package:brightpath/core/services/file_upload_models.dart';

import '../../helpers/fake_secure_storage.dart';

/// Configurable fake ApiClient.
///
/// For each verb you can supply either:
///   * a response body (Map) to return as `response.data`, or
///   * a DioException to throw, or
///   * `null` body to simulate `response.data == null`.
class _ConfigurableApiClient extends ApiClient {
  /// Per-path POST response bodies. A key present with a `null` value means
  /// "return a Response whose .data is null".
  final Map<String, Map<String, dynamic>?> postBodies;

  /// Per-path POST errors to throw instead of returning.
  final Map<String, Object> postErrors;

  /// Records every POST call as (path, data) for assertions.
  final List<MapEntry<String, dynamic>> postCalls = [];

  _ConfigurableApiClient({
    this.postBodies = const {},
    this.postErrors = const {},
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
    // A configured `null` body must surface as `response.data == null` so the
    // source's empty-response guard runs. Casting `null as T` (with the
    // non-nullable T = Map<String, dynamic>) would throw a TypeError before
    // the source ever sees it, so pass null straight through instead.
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
  // requestPresignedUrl — success branches
  // -------------------------------------------------------------------------
  group('FileUploadHttp.requestPresignedUrl', () {
    test('returns the inner `data` payload when wrapped', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': {
          'data': {
            'uploadUrl': 'https://storage.example.com/put',
            'fileId': 'file-123',
            'extra': 'kept',
          },
        },
      },);
      final http = FileUploadHttp(api);

      final payload = await http.requestPresignedUrl(
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
      );

      expect(payload['uploadUrl'], 'https://storage.example.com/put');
      expect(payload['fileId'], 'file-123');
      expect(payload['extra'], 'kept');
    });

    test('returns top-level body when there is no `data` wrapper', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': {
          'uploadUrl': 'https://storage.example.com/put2',
          'fileId': 'file-456',
        },
      },);
      final http = FileUploadHttp(api);

      final payload = await http.requestPresignedUrl(
        fileName: 'doc.pdf',
        mimeType: 'application/pdf',
      );

      expect(payload['uploadUrl'], 'https://storage.example.com/put2');
      expect(payload['fileId'], 'file-456');
    });

    test('sends fileName, mimeType and omits context when null', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': {
          'uploadUrl': 'u',
          'fileId': 'f',
        },
      },);
      final http = FileUploadHttp(api);

      await http.requestPresignedUrl(
        fileName: 'a.png',
        mimeType: 'image/png',
      );

      final sent = api.postCalls.single.value as Map<String, dynamic>;
      expect(sent['fileName'], 'a.png');
      expect(sent['mimeType'], 'image/png');
      expect(sent.containsKey('context'), isFalse);
    });

    test('includes context in the request body when provided', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': {
          'uploadUrl': 'u',
          'fileId': 'f',
        },
      },);
      final http = FileUploadHttp(api);

      await http.requestPresignedUrl(
        fileName: 'a.png',
        mimeType: 'image/png',
        context: 'avatar',
      );

      final sent = api.postCalls.single.value as Map<String, dynamic>;
      expect(sent['context'], 'avatar');
    });

    // -----------------------------------------------------------------------
    // requestPresignedUrl — failure branches
    // -----------------------------------------------------------------------
    test('throws when response body is null', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': null,
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(fileName: 'x', mimeType: 'image/png'),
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
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': {'fileId': 'f-only'},
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(fileName: 'x', mimeType: 'image/png'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('missing uploadUrl or fileId'),
          ),
        ),
      );
    });

    test('throws when fileId is missing', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/upload-url': {'uploadUrl': 'u-only'},
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(fileName: 'x', mimeType: 'image/png'),
        throwsA(isA<FileUploadException>()),
      );
    });

    test('wraps DioException into FileUploadException', () async {
      final api = _ConfigurableApiClient(postErrors: {
        '/files/upload-url': _dioError('/files/upload-url', message: 'timeout'),
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.requestPresignedUrl(fileName: 'x', mimeType: 'image/png'),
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
  // confirmUpload — success branches
  // -------------------------------------------------------------------------
  group('FileUploadHttp.confirmUpload', () {
    test('returns fileUrl from wrapped `data` payload', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/confirm': {
          'data': {'fileUrl': 'https://cdn.example.com/final.jpg'},
        },
      },);
      final http = FileUploadHttp(api);

      final url = await http.confirmUpload(fileId: 'file-123');
      expect(url, 'https://cdn.example.com/final.jpg');

      final sent = api.postCalls.single.value as Map<String, dynamic>;
      expect(sent['fileId'], 'file-123');
    });

    test('returns fileUrl from unwrapped top-level body', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/confirm': {'fileUrl': 'https://cdn.example.com/flat.png'},
      },);
      final http = FileUploadHttp(api);

      final url = await http.confirmUpload(fileId: 'f2');
      expect(url, 'https://cdn.example.com/flat.png');
    });

    // -----------------------------------------------------------------------
    // confirmUpload — failure branches
    // -----------------------------------------------------------------------
    test('throws when response body is null', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/confirm': null,
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.confirmUpload(fileId: 'f'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('Empty response'),
          ),
        ),
      );
    });

    test('throws when fileUrl is missing', () async {
      final api = _ConfigurableApiClient(postBodies: {
        '/files/confirm': {'somethingElse': true},
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.confirmUpload(fileId: 'f'),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('missing fileUrl'),
          ),
        ),
      );
    });

    test('wraps DioException into FileUploadException', () async {
      final api = _ConfigurableApiClient(postErrors: {
        '/files/confirm': _dioError('/files/confirm', message: 'reset'),
      },);
      final http = FileUploadHttp(api);

      expect(
        () => http.confirmUpload(fileId: 'f'),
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
