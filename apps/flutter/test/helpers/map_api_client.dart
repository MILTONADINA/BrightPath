import 'package:brightpath/core/api/api_client.dart';
import 'package:dio/dio.dart';

import 'fake_secure_storage.dart';

/// An [ApiClient] that returns canned responses keyed by request path, records
/// every path it was asked for, and never touches the network. Use it to
/// exercise production providers/resolvers over a deterministic backend.
class MapApiClient extends ApiClient {
  MapApiClient(this.responses, {this.errorPaths = const {}})
      : super(storage: FakeSecureStorage());

  /// path -> `response.data` body (a raw `List`/`Map`; the envelope is
  /// optional — resolvers tolerate both shapes).
  final Map<String, dynamic> responses;

  /// Paths that should throw a [DioException] instead of returning data.
  final Set<String> errorPaths;

  final List<String> requestedPaths = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    requestedPaths.add(path);
    if (errorPaths.contains(path)) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'boom',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: responses[path] as T?,
    );
  }
}
