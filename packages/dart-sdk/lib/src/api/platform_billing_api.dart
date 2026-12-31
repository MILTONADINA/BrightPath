//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/platform_billing_periods_controller_list200_response.dart';

class PlatformBillingApi {
  final Dio _dio;

  final Serializers _serializers;

  const PlatformBillingApi(this._dio, this._serializers);

  /// List one school&#39;s stored billing periods (keyset, at most 100)
  ///
  ///
  /// Parameters:
  /// * [tenantId]
  /// * [schoolId]
  /// * [limit]
  /// * [after] - next_after of the previous page
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [PlatformBillingPeriodsControllerList200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<PlatformBillingPeriodsControllerList200Response>>
      platformBillingPeriodsControllerList({
    required String tenantId,
    required String schoolId,
    num? limit = 25,
    DateTime? after,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path =
        r'/api/v1/platform/tenants/{tenantId}/schools/{schoolId}/billing-periods'
            .replaceAll(
                '{' r'tenantId' '}',
                encodeQueryParameter(
                        _serializers, tenantId, const FullType(String))
                    .toString())
            .replaceAll(
                '{' r'schoolId' '}',
                encodeQueryParameter(
                        _serializers, schoolId, const FullType(String))
                    .toString());
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{
        ...?headers,
      },
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {
            'type': 'http',
            'scheme': 'bearer',
            'name': 'supabase-jwt',
          },
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (after != null)
        r'after':
            encodeQueryParameter(_serializers, after, const FullType(DateTime)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    PlatformBillingPeriodsControllerList200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  PlatformBillingPeriodsControllerList200Response),
            ) as PlatformBillingPeriodsControllerList200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<PlatformBillingPeriodsControllerList200Response>(
      data: _responseData,
      headers: _response.headers,
      isRedirect: _response.isRedirect,
      requestOptions: _response.requestOptions,
      redirects: _response.redirects,
      statusCode: _response.statusCode,
      statusMessage: _response.statusMessage,
      extra: _response.extra,
    );
  }
}
