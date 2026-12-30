import 'package:dio/dio.dart';

import '../security/transport_trust_interceptor.dart';
import 'authenticated_redirect_policy.dart';

/// Extra key carrying the URIs visited by one redirect chain.
const authenticatedRedirectChainKey = 'authenticatedRedirectChain';

/// The only headers a foreign-origin redirect may carry: no session identity.
const _bareHeaderAllowlist = {'content-type', 'accept'};

/// Headers describing a request body; dropped when the body is dropped.
const _bodyHeaders = {'content-length', 'content-type', 'content-encoding'};

/// Interceptor glue for onResponse: true when the 3xx was followed and the
/// handler settled; false when the response must pass on unchanged.
Future<bool> followRedirectOnResponse(
  Dio authenticated,
  Response<dynamic> response,
  ResponseInterceptorHandler handler,
) async {
  final Response<dynamic>? followed;
  try {
    followed = await followAuthenticatedRedirect(authenticated, response);
  } on DioException catch (failure) {
    handler.reject(failure);
    return true;
  }
  if (followed == null) return false;
  handler.resolve(followed);
  return true;
}

/// Interceptor glue for onError (default validateStatus reports a 3xx as
/// badResponse): true when the redirect was followed and the handler settled.
Future<bool> followRedirectOnError(
  Dio authenticated,
  DioException err,
  ErrorInterceptorHandler handler,
) async {
  final response = err.response;
  if (err.type != DioExceptionType.badResponse || response == null) {
    return false;
  }
  final Response<dynamic>? followed;
  try {
    followed = await followAuthenticatedRedirect(authenticated, response);
  } on DioException catch (failure) {
    handler.next(failure);
    return true;
  }
  if (followed == null) return false;
  handler.resolve(followed);
  return true;
}

/// Follows a 3xx under the ADR-012 4.6 policy. Returns null when the policy
/// stops, so the caller passes the 3xx on unchanged. A same-origin target is
/// re-issued through [authenticated] (its interceptor re-attaches the Bearer);
/// any other origin is re-issued bare, through the same HTTP adapter only.
/// Throws [DioException] when the followed request fails.
Future<Response<dynamic>?> followAuthenticatedRedirect(
  Dio authenticated,
  Response<dynamic> response,
) async {
  final request = response.requestOptions;
  final chain = _chainOf(request);
  final step = decideAuthenticatedRedirect(
    requestUri: request.uri,
    method: request.method,
    status: response.statusCode ?? 0,
    location: _location(response),
    chain: chain,
  );
  if (step is! RedirectFollow) return null;

  final visited = [...chain, step.uri];
  if (step.sameOrigin) {
    // The interceptor is the only source of the Bearer: a copied one is dropped.
    final drop = {'authorization', if (step.dropBody) ..._bodyHeaders};
    final next = request.copyWith(
      path: step.uri.toString(),
      queryParameters: const <String, dynamic>{},
      method: step.method,
      headers: _without(request.headers, drop),
      extra: {...request.extra, authenticatedRedirectChainKey: visited},
    );
    if (step.dropBody) next.data = null;
    return authenticated.fetch<dynamic>(next);
  }

  final bare = Dio(
    BaseOptions(
      followRedirects: false,
      connectTimeout: authenticated.options.connectTimeout,
      sendTimeout: authenticated.options.sendTimeout,
      receiveTimeout: authenticated.options.receiveTimeout,
    ),
  )
    ..httpClientAdapter = authenticated.httpClientAdapter
    // The shared trust monitor still observes the foreign hop (FR-015): a
    // certificate failure there must show. It adds no header and no credential.
    ..interceptors.addAll(
      authenticated.interceptors.whereType<TransportTrustInterceptor>(),
    );
  final foreign = RequestOptions(
    path: step.uri.replace(userInfo: '').toString(),
    method: step.method,
    data: step.dropBody ? null : request.data,
    headers: _bareHeaders(request.headers),
    responseType: request.responseType,
    followRedirects: false,
  );
  return bare.fetch<dynamic>(foreign);
}

List<Uri> _chainOf(RequestOptions request) {
  final raw = request.extra[authenticatedRedirectChainKey];
  return raw is List<Uri> ? raw : [request.uri];
}

String? _location(Response<dynamic> response) {
  for (final entry in response.headers.map.entries) {
    if (entry.key.toLowerCase() == 'location' && entry.value.isNotEmpty) {
      return entry.value.first;
    }
  }
  return null;
}

/// A filtered copy. Not removeWhere: on SDK 3.47.4 removeWhere on Dio's
/// case-insensitive header map corrupts it (the next insert throws).
Map<String, dynamic> _without(
  Map<String, dynamic> headers,
  Set<String> names,
) =>
    {
      for (final entry in headers.entries)
        if (!names.contains(entry.key.toLowerCase())) entry.key: entry.value,
    };

Map<String, dynamic> _bareHeaders(Map<String, dynamic> headers) => {
      for (final entry in headers.entries)
        if (_bareHeaderAllowlist.contains(entry.key.toLowerCase()))
          entry.key: entry.value,
    };
