// Feature 73 (BPB-PROVIDER-CUSTODY) FR-012: "every Edge Function and backend
// Supabase call MUST inspect the resolved `{ data, error }` result; an
// unchecked write ... MUST fail the operation and retain the failure."
//
// NOT_PROVEN on the native client, with the exact missing piece: the retained
// Edge Function and backend Supabase writes, their resolved `{ data, error }`
// inspection and their failure retention are server-owned. apps/flutter/lib
// issues no Supabase or Edge Function business call at all (Supabase is used
// only for identity), so there is nothing here that could swallow one.
//
// What IS true and driven below on the production upload helper
// (`FileUploadHttp`, used by `FileUploadService`): a resolved 200 body is
// inspected rather than assumed to be success — a body without `uploadUrl` or
// `path` fails the reservation, a confirm body without an id fails the
// confirmation, and a file record without a signed url yields no url instead
// of an invented one — and every request goes to a NestJS `/files/*`
// operation.
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/services/file_upload_http.dart';
import 'package:brightpath/core/services/file_upload_models.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

/// The HTTP boundary only: every response is a resolved body, as a Supabase
/// client resolving `{ data, error }` with no exception would be.
class _ResolvedApiClient extends ApiClient {
  _ResolvedApiClient({
    Map<String, Map<String, dynamic>?> postBodies = const {},
    Map<String, Map<String, dynamic>?> getBodies = const {},
  })  : _postBodies = postBodies,
        _getBodies = getBodies,
        super(storage: FakeSecureStorage());

  final Map<String, Map<String, dynamic>?> _postBodies;
  final Map<String, Map<String, dynamic>?> _getBodies;
  final List<String> calls = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    if (!_postBodies.containsKey(path)) {
      throw StateError('No fake body for POST $path');
    }
    final body = _postBodies[path];
    return Response<T>(
      data: body as T?,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    calls.add('GET $path');
    if (!_getBodies.containsKey(path)) {
      throw StateError('No fake body for GET $path');
    }
    final body = _getBodies[path];
    return Response<T>(
      data: body as T?,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

Future<Object?> _failureOf(Future<void> Function() run) async {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return null;
}

void main() {
  test(
    'BP-BLUEPRINT-0447-001 FR-012 NOT_PROVEN (Edge Function and backend '
    'Supabase {data, error} writes are server-owned: the native client issues '
    'no Supabase or Edge Function business call, so their resolved-result '
    'inspection and failure retention cannot be exercised here)',
    () async {
      // A resolved 200 body that omits the reservation fields is a failure,
      // not a silent success.
      final reserveApi = _ResolvedApiClient(
        postBodies: {
          '/files/upload-url': {'uploadUrl': 'https://storage.test/o'},
        },
      );
      final reserveFailure = await _failureOf(
        () => FileUploadHttp(reserveApi).requestPresignedUrl(
          filename: 'a.pdf',
          mimeType: 'application/pdf',
          fileSize: 3,
          category: 'document',
        ),
      );
      expect(reserveFailure, isA<FileUploadException>());
      expect(
        (reserveFailure! as FileUploadException).message,
        'upload-url response missing uploadUrl or path',
      );

      // An empty resolved body is refused too, never read as success.
      final emptyApi = _ResolvedApiClient(postBodies: {'/files/confirm': null});
      final emptyFailure = await _failureOf(
        () => FileUploadHttp(
          emptyApi,
        ).confirmUpload(path: 'school-1/a.pdf', category: 'document'),
      );
      expect(emptyFailure, isA<FileUploadException>());
      expect(
        (emptyFailure! as FileUploadException).message,
        'Empty response from confirm endpoint',
      );

      // A confirm body without a file id fails the operation.
      final confirmApi = _ResolvedApiClient(
        postBodies: {
          '/files/confirm': {'path': 'school-1/a.pdf'},
        },
      );
      final confirmFailure = await _failureOf(
        () => FileUploadHttp(
          confirmApi,
        ).confirmUpload(path: 'school-1/a.pdf', category: 'document'),
      );
      expect(confirmFailure, isA<FileUploadException>());
      expect(
        (confirmFailure! as FileUploadException).message,
        'confirm response missing id',
      );

      // A file record without a usable url yields no url: the client invents
      // no read capability of its own.
      final readApi = _ResolvedApiClient(
        getBodies: {
          '/files/file-1': {'path': 'school-1/a.pdf'},
        },
      );
      expect(await FileUploadHttp(readApi).fetchSignedUrl('file-1'), '');

      // Every call is a NestJS `/files/*` operation; the client has no
      // Supabase or Edge Function effect to leave unchecked.
      for (final api in [reserveApi, emptyApi, confirmApi, readApi]) {
        for (final call in api.calls) {
          expect(
            call.split(' ').last.startsWith('/files/'),
            isTrue,
            reason: call,
          );
        }
      }
    },
  );
}
