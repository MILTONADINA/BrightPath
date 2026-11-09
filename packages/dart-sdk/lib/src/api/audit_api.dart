//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/audit_controller_create201_response.dart';
import 'package:brightpath_api/src/model/audit_controller_search200_response.dart';
import 'package:brightpath_api/src/model/create_audit_log_dto.dart';

class AuditApi {
  final Dio _dio;

  final Serializers _serializers;

  const AuditApi(this._dio, this._serializers);

  /// Record an audit-log entry for the current tenant
  ///
  ///
  /// Parameters:
  /// * [createAuditLogDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditControllerCreate201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditControllerCreate201Response>> auditControllerCreate({
    required CreateAuditLogDto createAuditLogDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {'type': 'http', 'scheme': 'bearer', 'name': 'supabase-jwt'},
        ],
        ...?extra,
      },
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(CreateAuditLogDto);
      _bodyData = _serializers.serialize(
        createAuditLogDto,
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

    AuditControllerCreate201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(AuditControllerCreate201Response),
            ) as AuditControllerCreate201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditControllerCreate201Response>(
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

  /// Search audit facts: operator sees control-plane facts; school administrator sees their school
  ///
  ///
  /// Parameters:
  /// * [limit] - Page size (1-100, default 50)
  /// * [after] - Opaque cursor returned as meta.nextCursor by the previous page
  /// * [createdFrom] - Earliest created_at (inclusive), ISO 8601
  /// * [createdTo] - Latest created_at (exclusive), ISO 8601
  /// * [actorId] - Acting user id (actor)
  /// * [action] - Exact action, e.g. UPDATE
  /// * [entityType] - Exact resource_type (entity)
  /// * [entityId] - Resource id (entity)
  /// * [schoolId] - School to search. Required for school administrators when they hold more than one school; must be a school they hold a role in. Ignored for the platform operator.
  /// * [tenantId] - Tenant to search. Platform operator only; ignored for school administrators.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditControllerSearch200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditControllerSearch200Response>> auditControllerSearch({
    int? limit = 50,
    String? after,
    String? createdFrom,
    String? createdTo,
    String? actorId,
    String? action,
    String? entityType,
    String? entityId,
    String? schoolId,
    String? tenantId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs';
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {'type': 'http', 'scheme': 'bearer', 'name': 'supabase-jwt'},
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(int),
        ),
      if (after != null)
        r'after': encodeQueryParameter(
          _serializers,
          after,
          const FullType(String),
        ),
      if (createdFrom != null)
        r'created_from': encodeQueryParameter(
          _serializers,
          createdFrom,
          const FullType(String),
        ),
      if (createdTo != null)
        r'created_to': encodeQueryParameter(
          _serializers,
          createdTo,
          const FullType(String),
        ),
      if (actorId != null)
        r'actor_id': encodeQueryParameter(
          _serializers,
          actorId,
          const FullType(String),
        ),
      if (action != null)
        r'action': encodeQueryParameter(
          _serializers,
          action,
          const FullType(String),
        ),
      if (entityType != null)
        r'entity_type': encodeQueryParameter(
          _serializers,
          entityType,
          const FullType(String),
        ),
      if (entityId != null)
        r'entity_id': encodeQueryParameter(
          _serializers,
          entityId,
          const FullType(String),
        ),
      if (schoolId != null)
        r'school_id': encodeQueryParameter(
          _serializers,
          schoolId,
          const FullType(String),
        ),
      if (tenantId != null)
        r'tenant_id': encodeQueryParameter(
          _serializers,
          tenantId,
          const FullType(String),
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

    AuditControllerSearch200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(AuditControllerSearch200Response),
            ) as AuditControllerSearch200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditControllerSearch200Response>(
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
