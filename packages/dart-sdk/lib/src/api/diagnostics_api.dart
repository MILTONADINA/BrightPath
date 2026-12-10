//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/model/provider_data_exchange_diagnostics_controller_engage_kill_switch200_response.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_diagnostics_controller_evaluate_admission200_response.dart';
import 'package:brightpath_api/src/model/provider_data_exchange_diagnostics_environment_dto.dart';

class DiagnosticsApi {
  final Dio _dio;

  final Serializers _serializers;

  const DiagnosticsApi(this._dio, this._serializers);

  /// Engage the diagnostics kill switch for an environment (no redeploy)
  ///
  ///
  /// Parameters:
  /// * [providerDataExchangeDiagnosticsEnvironmentDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ProviderDataExchangeDiagnosticsControllerEngageKillSwitch200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
          Response<
              ProviderDataExchangeDiagnosticsControllerEngageKillSwitch200Response>>
      providerDataExchangeDiagnosticsControllerEngageKillSwitch({
    required ProviderDataExchangeDiagnosticsEnvironmentDto
        providerDataExchangeDiagnosticsEnvironmentDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/analytics/diagnostics/kill-switch';
    final _options = Options(
      method: r'POST',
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
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(ProviderDataExchangeDiagnosticsEnvironmentDto);
      _bodyData = _serializers.serialize(
          providerDataExchangeDiagnosticsEnvironmentDto,
          specifiedType: _type);
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _options.compose(
          _dio.options,
          _path,
        ),
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    final _response = await _dio.request<Object>(
      _path,
      data: _bodyData,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    ProviderDataExchangeDiagnosticsControllerEngageKillSwitch200Response?
        _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  ProviderDataExchangeDiagnosticsControllerEngageKillSwitch200Response),
            ) as ProviderDataExchangeDiagnosticsControllerEngageKillSwitch200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<
        ProviderDataExchangeDiagnosticsControllerEngageKillSwitch200Response>(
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

  /// Evaluate the environment diagnostics profile against the admission checklist (read-only verdict)
  ///
  ///
  /// Parameters:
  /// * [providerDataExchangeDiagnosticsEnvironmentDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ProviderDataExchangeDiagnosticsControllerEvaluateAdmission200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
          Response<
              ProviderDataExchangeDiagnosticsControllerEvaluateAdmission200Response>>
      providerDataExchangeDiagnosticsControllerEvaluateAdmission({
    required ProviderDataExchangeDiagnosticsEnvironmentDto
        providerDataExchangeDiagnosticsEnvironmentDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/analytics/diagnostics/admission';
    final _options = Options(
      method: r'POST',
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
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(ProviderDataExchangeDiagnosticsEnvironmentDto);
      _bodyData = _serializers.serialize(
          providerDataExchangeDiagnosticsEnvironmentDto,
          specifiedType: _type);
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _options.compose(
          _dio.options,
          _path,
        ),
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    final _response = await _dio.request<Object>(
      _path,
      data: _bodyData,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    ProviderDataExchangeDiagnosticsControllerEvaluateAdmission200Response?
        _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  ProviderDataExchangeDiagnosticsControllerEvaluateAdmission200Response),
            ) as ProviderDataExchangeDiagnosticsControllerEvaluateAdmission200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<
        ProviderDataExchangeDiagnosticsControllerEvaluateAdmission200Response>(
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
