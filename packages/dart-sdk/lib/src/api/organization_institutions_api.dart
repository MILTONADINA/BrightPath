//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/institution_model_append_taxonomy_dto.dart';
import 'package:brightpath_api/src/model/institution_model_create_institution_dto.dart';
import 'package:brightpath_api/src/model/institution_model_publish_policy_dto.dart';
import 'package:brightpath_api/src/model/organization_institution_policy_controller_history200_response.dart';
import 'package:brightpath_api/src/model/organization_institution_policy_controller_publish200_response.dart';
import 'package:brightpath_api/src/model/organization_institutions_controller_append_taxonomy201_response.dart';
import 'package:brightpath_api/src/model/organization_institutions_controller_create201_response.dart';
import 'package:brightpath_api/src/model/organization_institutions_controller_list_taxonomy200_response.dart';
import 'package:brightpath_api/src/model/organization_institutions_controller_operation_access200_response.dart';

class OrganizationInstitutionsApi {
  final Dio _dio;

  final Serializers _serializers;

  const OrganizationInstitutionsApi(this._dio, this._serializers);

  /// Policy version history (keyset, limit &lt;&#x3D; 100)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [limit]
  /// * [beforeVersionNo] - Return versions below this version_no.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [OrganizationInstitutionPolicyControllerHistory200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<OrganizationInstitutionPolicyControllerHistory200Response>>
  organizationInstitutionPolicyControllerHistory({
    required String id,
    num? limit = 25,
    num? beforeVersionNo,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/organization/institutions/{id}/policy/history'
        .replaceAll(
          '{'
          r'id'
          '}',
          encodeQueryParameter(
            _serializers,
            id,
            const FullType(String),
          ).toString(),
        );
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(num),
        ),
      if (beforeVersionNo != null)
        r'before_version_no': encodeQueryParameter(
          _serializers,
          beforeVersionNo,
          const FullType(num),
        ),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    OrganizationInstitutionPolicyControllerHistory200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    OrganizationInstitutionPolicyControllerHistory200Response,
                  ),
                )
                as OrganizationInstitutionPolicyControllerHistory200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<OrganizationInstitutionPolicyControllerHistory200Response>(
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

  /// Publish a new immutable policy version (age, guardian, calendar, grading, attendance); 422 POLICY_INCOMPLETE names the missing element
  ///
  ///
  /// Parameters:
  /// * [id] - Leaf organization id
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Bound to intent_id; a reused key with a different body answers 409.
  /// * [institutionModelPublishPolicyDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [OrganizationInstitutionPolicyControllerPublish200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<OrganizationInstitutionPolicyControllerPublish200Response>>
  organizationInstitutionPolicyControllerPublish({
    required String id,
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required InstitutionModelPublishPolicyDto institutionModelPublishPolicyDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/organization/institutions/{id}/policy'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
    final _options = Options(
      method: r'PUT',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'x-idempotency-key': xIdempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
        ...?headers,
      },
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(InstitutionModelPublishPolicyDto);
      _bodyData = _serializers.serialize(
        institutionModelPublishPolicyDto,
        specifiedType: _type,
      );
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _options.compose(_dio.options, _path),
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

    OrganizationInstitutionPolicyControllerPublish200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    OrganizationInstitutionPolicyControllerPublish200Response,
                  ),
                )
                as OrganizationInstitutionPolicyControllerPublish200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<OrganizationInstitutionPolicyControllerPublish200Response>(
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

  /// Append a taxonomy version (classification only; enables no operation)
  ///
  ///
  /// Parameters:
  /// * [id] - Leaf organization id
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Bound to intent_id; a reused key with a different body answers 409.
  /// * [institutionModelAppendTaxonomyDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [OrganizationInstitutionsControllerAppendTaxonomy201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<OrganizationInstitutionsControllerAppendTaxonomy201Response>>
  organizationInstitutionsControllerAppendTaxonomy({
    required String id,
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required InstitutionModelAppendTaxonomyDto
    institutionModelAppendTaxonomyDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/organization/institutions/{id}/taxonomy-versions'
        .replaceAll(
          '{'
          r'id'
          '}',
          encodeQueryParameter(
            _serializers,
            id,
            const FullType(String),
          ).toString(),
        );
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'x-idempotency-key': xIdempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
        ...?headers,
      },
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(InstitutionModelAppendTaxonomyDto);
      _bodyData = _serializers.serialize(
        institutionModelAppendTaxonomyDto,
        specifiedType: _type,
      );
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _options.compose(_dio.options, _path),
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

    OrganizationInstitutionsControllerAppendTaxonomy201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    OrganizationInstitutionsControllerAppendTaxonomy201Response,
                  ),
                )
                as OrganizationInstitutionsControllerAppendTaxonomy201Response;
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
      OrganizationInstitutionsControllerAppendTaxonomy201Response
    >(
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

  /// Create an institution as one school leaf + one schools profile + taxonomy version 1 (422 LEAF_TYPE_INVALID for any other leaf type)
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Bound to intent_id; a reused key with a different body answers 409.
  /// * [institutionModelCreateInstitutionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [OrganizationInstitutionsControllerCreate201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<OrganizationInstitutionsControllerCreate201Response>>
  organizationInstitutionsControllerCreate({
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required InstitutionModelCreateInstitutionDto
    institutionModelCreateInstitutionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/organization/institutions';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'x-idempotency-key': xIdempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
        ...?headers,
      },
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(InstitutionModelCreateInstitutionDto);
      _bodyData = _serializers.serialize(
        institutionModelCreateInstitutionDto,
        specifiedType: _type,
      );
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _options.compose(_dio.options, _path),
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

    OrganizationInstitutionsControllerCreate201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    OrganizationInstitutionsControllerCreate201Response,
                  ),
                )
                as OrganizationInstitutionsControllerCreate201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<OrganizationInstitutionsControllerCreate201Response>(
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

  /// Taxonomy version history (keyset, limit &lt;&#x3D; 100)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [limit]
  /// * [beforeVersionNo] - Return versions below this version_no.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [OrganizationInstitutionsControllerListTaxonomy200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<OrganizationInstitutionsControllerListTaxonomy200Response>>
  organizationInstitutionsControllerListTaxonomy({
    required String id,
    num? limit = 25,
    num? beforeVersionNo,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/organization/institutions/{id}/taxonomy-versions'
        .replaceAll(
          '{'
          r'id'
          '}',
          encodeQueryParameter(
            _serializers,
            id,
            const FullType(String),
          ).toString(),
        );
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(num),
        ),
      if (beforeVersionNo != null)
        r'before_version_no': encodeQueryParameter(
          _serializers,
          beforeVersionNo,
          const FullType(num),
        ),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    OrganizationInstitutionsControllerListTaxonomy200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    OrganizationInstitutionsControllerListTaxonomy200Response,
                  ),
                )
                as OrganizationInstitutionsControllerListTaxonomy200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<OrganizationInstitutionsControllerListTaxonomy200Response>(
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

  /// Access verdict for one exact operation; a taxonomy value never admits an operation
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [operation] - Exact catalogue operation id
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [OrganizationInstitutionsControllerOperationAccess200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<OrganizationInstitutionsControllerOperationAccess200Response>>
  organizationInstitutionsControllerOperationAccess({
    required String id,
    required String operation,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path =
        r'/api/v1/organization/institutions/{id}/operations/{operation}/access'
            .replaceAll(
              '{'
              r'id'
              '}',
              encodeQueryParameter(
                _serializers,
                id,
                const FullType(String),
              ).toString(),
            )
            .replaceAll(
              '{'
              r'operation'
              '}',
              encodeQueryParameter(
                _serializers,
                operation,
                const FullType(String),
              ).toString(),
            );
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      validateStatus: validateStatus,
    );

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    OrganizationInstitutionsControllerOperationAccess200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    OrganizationInstitutionsControllerOperationAccess200Response,
                  ),
                )
                as OrganizationInstitutionsControllerOperationAccess200Response;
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
      OrganizationInstitutionsControllerOperationAccess200Response
    >(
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
