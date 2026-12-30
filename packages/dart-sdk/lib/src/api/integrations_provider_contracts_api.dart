//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/catalogue_publish_dto.dart';
import 'package:brightpath_api/src/model/catalogue_source_decision_dto.dart';
import 'package:brightpath_api/src/model/provider_contract_source_dto.dart';
import 'package:brightpath_api/src/model/provider_contract_sources_controller_decide201_response.dart';
import 'package:brightpath_api/src/model/provider_contract_sources_controller_publish201_response.dart';
import 'package:brightpath_api/src/model/provider_contract_sources_controller_read200_response.dart';
import 'package:brightpath_api/src/model/provider_contract_sources_controller_stage201_response.dart';

class IntegrationsProviderContractsApi {
  final Dio _dio;

  final Serializers _serializers;

  const IntegrationsProviderContractsApi(this._dio, this._serializers);

  /// Review or revoke a contract source
  ///
  ///
  /// Parameters:
  /// * [sourceRef]
  /// * [sourceVersion]
  /// * [idempotencyKey] - Bound to this operation, caller and body (FR-016)
  /// * [catalogueSourceDecisionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ProviderContractSourcesControllerDecide201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ProviderContractSourcesControllerDecide201Response>>
      providerContractSourcesControllerDecide({
    required String sourceRef,
    required num sourceVersion,
    required String idempotencyKey,
    required CatalogueSourceDecisionDto catalogueSourceDecisionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path =
        r'/api/v1/platform/provider-contracts/sources/{sourceRef}/versions/{sourceVersion}/decisions'
            .replaceAll(
                '{' r'sourceRef' '}',
                encodeQueryParameter(
                        _serializers, sourceRef, const FullType(String))
                    .toString())
            .replaceAll(
                '{' r'sourceVersion' '}',
                encodeQueryParameter(
                        _serializers, sourceVersion, const FullType(num))
                    .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(CatalogueSourceDecisionDto);
      _bodyData = _serializers.serialize(catalogueSourceDecisionDto,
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

    ProviderContractSourcesControllerDecide201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  ProviderContractSourcesControllerDecide201Response),
            ) as ProviderContractSourcesControllerDecide201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ProviderContractSourcesControllerDecide201Response>(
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

  /// Publish a reviewed contract source
  ///
  ///
  /// Parameters:
  /// * [sourceRef]
  /// * [sourceVersion]
  /// * [idempotencyKey] - Bound to this operation, caller and body (FR-016)
  /// * [cataloguePublishDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ProviderContractSourcesControllerPublish201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ProviderContractSourcesControllerPublish201Response>>
      providerContractSourcesControllerPublish({
    required String sourceRef,
    required num sourceVersion,
    required String idempotencyKey,
    required CataloguePublishDto cataloguePublishDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path =
        r'/api/v1/platform/provider-contracts/sources/{sourceRef}/versions/{sourceVersion}/publications'
            .replaceAll(
                '{' r'sourceRef' '}',
                encodeQueryParameter(
                        _serializers, sourceRef, const FullType(String))
                    .toString())
            .replaceAll(
                '{' r'sourceVersion' '}',
                encodeQueryParameter(
                        _serializers, sourceVersion, const FullType(num))
                    .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(CataloguePublishDto);
      _bodyData =
          _serializers.serialize(cataloguePublishDto, specifiedType: _type);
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

    ProviderContractSourcesControllerPublish201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  ProviderContractSourcesControllerPublish201Response),
            ) as ProviderContractSourcesControllerPublish201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ProviderContractSourcesControllerPublish201Response>(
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

  /// Read one contract source version
  ///
  ///
  /// Parameters:
  /// * [sourceRef]
  /// * [sourceVersion]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ProviderContractSourcesControllerRead200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ProviderContractSourcesControllerRead200Response>>
      providerContractSourcesControllerRead({
    required String sourceRef,
    required num sourceVersion,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path =
        r'/api/v1/platform/provider-contracts/sources/{sourceRef}/versions/{sourceVersion}'
            .replaceAll(
                '{' r'sourceRef' '}',
                encodeQueryParameter(
                        _serializers, sourceRef, const FullType(String))
                    .toString())
            .replaceAll(
                '{' r'sourceVersion' '}',
                encodeQueryParameter(
                        _serializers, sourceVersion, const FullType(num))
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

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    ProviderContractSourcesControllerRead200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  ProviderContractSourcesControllerRead200Response),
            ) as ProviderContractSourcesControllerRead200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ProviderContractSourcesControllerRead200Response>(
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

  /// Stage one immutable contract source
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Bound to this operation, caller and body (FR-016)
  /// * [providerContractSourceDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ProviderContractSourcesControllerStage201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ProviderContractSourcesControllerStage201Response>>
      providerContractSourcesControllerStage({
    required String idempotencyKey,
    required ProviderContractSourceDto providerContractSourceDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/platform/provider-contracts/sources';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(ProviderContractSourceDto);
      _bodyData = _serializers.serialize(providerContractSourceDto,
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

    ProviderContractSourcesControllerStage201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  ProviderContractSourcesControllerStage201Response),
            ) as ProviderContractSourcesControllerStage201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ProviderContractSourcesControllerStage201Response>(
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
