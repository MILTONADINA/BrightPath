//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'dart:typed_data';
import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/audit_access_grants_controller_request201_response.dart';
import 'package:brightpath_api/src/model/audit_controller_create201_response.dart';
import 'package:brightpath_api/src/model/audit_controller_search200_response.dart';
import 'package:brightpath_api/src/model/audit_integrity_controller_search200_response.dart';
import 'package:brightpath_api/src/model/audit_integrity_controller_verify200_response.dart';
import 'package:brightpath_api/src/model/audit_search_snapshot_controller_create_snapshot201_response.dart';
import 'package:brightpath_api/src/model/audit_search_snapshot_controller_search200_response.dart';
import 'package:brightpath_api/src/model/audit_verify_controller_verify200_response.dart';
import 'package:brightpath_api/src/model/create_audit_log_dto.dart';
import 'package:brightpath_api/src/model/security_audit_approve_grant_dto.dart';
import 'package:brightpath_api/src/model/security_audit_controller_create201_response.dart';
import 'package:brightpath_api/src/model/security_audit_create_export_dto.dart';
import 'package:brightpath_api/src/model/security_audit_request_grant_dto.dart';
import 'package:brightpath_api/src/model/security_audit_verify_dto.dart';
import 'package:brightpath_api/src/model/tenant_isolation_audit_snapshot_create_dto.dart';

class AuditApi {
  final Dio _dio;

  final Serializers _serializers;

  const AuditApi(this._dio, this._serializers);

  /// Approve a grant (a second, distinct principal)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [securityAuditApproveGrantDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditAccessGrantsControllerRequest201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditAccessGrantsControllerRequest201Response>>
  auditAccessGrantsControllerApprove({
    required String id,
    required SecurityAuditApproveGrantDto securityAuditApproveGrantDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/access-grants/{id}/approve'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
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
      const _type = FullType(SecurityAuditApproveGrantDto);
      _bodyData = _serializers.serialize(
        securityAuditApproveGrantDto,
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

    AuditAccessGrantsControllerRequest201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditAccessGrantsControllerRequest201Response,
                  ),
                )
                as AuditAccessGrantsControllerRequest201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditAccessGrantsControllerRequest201Response>(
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

  /// Request a time-limited exceptional disclosure grant
  ///
  ///
  /// Parameters:
  /// * [securityAuditRequestGrantDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditAccessGrantsControllerRequest201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditAccessGrantsControllerRequest201Response>>
  auditAccessGrantsControllerRequest({
    required SecurityAuditRequestGrantDto securityAuditRequestGrantDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/access-grants';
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
      const _type = FullType(SecurityAuditRequestGrantDto);
      _bodyData = _serializers.serialize(
        securityAuditRequestGrantDto,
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

    AuditAccessGrantsControllerRequest201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditAccessGrantsControllerRequest201Response,
                  ),
                )
                as AuditAccessGrantsControllerRequest201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditAccessGrantsControllerRequest201Response>(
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

  /// Revoke a grant; delivered bytes are not recalled
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [securityAuditApproveGrantDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditAccessGrantsControllerRequest201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditAccessGrantsControllerRequest201Response>>
  auditAccessGrantsControllerRevoke({
    required String id,
    required SecurityAuditApproveGrantDto securityAuditApproveGrantDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/access-grants/{id}/revoke'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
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
      const _type = FullType(SecurityAuditApproveGrantDto);
      _bodyData = _serializers.serialize(
        securityAuditApproveGrantDto,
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

    AuditAccessGrantsControllerRequest201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditAccessGrantsControllerRequest201Response,
                  ),
                )
                as AuditAccessGrantsControllerRequest201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditAccessGrantsControllerRequest201Response>(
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
                  specifiedType: const FullType(
                    AuditControllerCreate201Response,
                  ),
                )
                as AuditControllerCreate201Response;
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
                  specifiedType: const FullType(
                    AuditControllerSearch200Response,
                  ),
                )
                as AuditControllerSearch200Response;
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

  /// Search audit facts (metadata only). The search is itself recorded as an access-audit fact.
  ///
  ///
  /// Parameters:
  /// * [tenantId] - Tenant to search. Required for a platform operator; ignored for a school administrator (their JWT tenant is used).
  /// * [organizationId] - School (ADR-006 leaf organization). Required when a school administrator holds roles in more than one school.
  /// * [from] - Earliest occurred_at (inclusive), ISO 8601
  /// * [to] - Latest occurred_at (exclusive), ISO 8601
  /// * [catalogueOperationId] - Catalogue operation id
  /// * [principalId] - Principal id
  /// * [cursor] - Opaque cursor returned as meta.next_cursor by the previous page
  /// * [limit] - Page size (1-100, default 25)
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditIntegrityControllerSearch200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditIntegrityControllerSearch200Response>>
  auditIntegrityControllerSearch({
    String? tenantId,
    String? organizationId,
    String? from,
    String? to,
    String? catalogueOperationId,
    String? principalId,
    String? cursor,
    int? limit = 25,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit/events';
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
      if (tenantId != null)
        r'tenant_id': encodeQueryParameter(
          _serializers,
          tenantId,
          const FullType(String),
        ),
      if (organizationId != null)
        r'organization_id': encodeQueryParameter(
          _serializers,
          organizationId,
          const FullType(String),
        ),
      if (from != null)
        r'from': encodeQueryParameter(
          _serializers,
          from,
          const FullType(String),
        ),
      if (to != null)
        r'to': encodeQueryParameter(_serializers, to, const FullType(String)),
      if (catalogueOperationId != null)
        r'catalogue_operation_id': encodeQueryParameter(
          _serializers,
          catalogueOperationId,
          const FullType(String),
        ),
      if (principalId != null)
        r'principal_id': encodeQueryParameter(
          _serializers,
          principalId,
          const FullType(String),
        ),
      if (cursor != null)
        r'cursor': encodeQueryParameter(
          _serializers,
          cursor,
          const FullType(String),
        ),
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(int),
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

    AuditIntegrityControllerSearch200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditIntegrityControllerSearch200Response,
                  ),
                )
                as AuditIntegrityControllerSearch200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditIntegrityControllerSearch200Response>(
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

  /// Verify one tenant audit chain over a sequence range (operator capability audit.integrity.verify)
  ///
  ///
  /// Parameters:
  /// * [tenantId] - Tenant whose chain is verified
  /// * [fromSequence] - First sequence of the range (inclusive), decimal string
  /// * [toSequence] - Last sequence of the range (inclusive), decimal string. At most 50000 facts per request.
  /// * [checkpointSequence] - Externally retained checkpoint sequence (export manifest or backup receipt). Send with checkpoint_hash.
  /// * [checkpointHash] - Chain hash recorded at checkpoint_sequence (64 lowercase hex)
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditIntegrityControllerVerify200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditIntegrityControllerVerify200Response>>
  auditIntegrityControllerVerify({
    required String tenantId,
    required String fromSequence,
    required String toSequence,
    String? checkpointSequence,
    String? checkpointHash,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/platform/audit/integrity';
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
      r'tenant_id': encodeQueryParameter(
        _serializers,
        tenantId,
        const FullType(String),
      ),
      r'from_sequence': encodeQueryParameter(
        _serializers,
        fromSequence,
        const FullType(String),
      ),
      r'to_sequence': encodeQueryParameter(
        _serializers,
        toSequence,
        const FullType(String),
      ),
      if (checkpointSequence != null)
        r'checkpoint_sequence': encodeQueryParameter(
          _serializers,
          checkpointSequence,
          const FullType(String),
        ),
      if (checkpointHash != null)
        r'checkpoint_hash': encodeQueryParameter(
          _serializers,
          checkpointHash,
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

    AuditIntegrityControllerVerify200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditIntegrityControllerVerify200Response,
                  ),
                )
                as AuditIntegrityControllerVerify200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditIntegrityControllerVerify200Response>(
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

  /// Create a snapshot bound to the caller, scope, filters, order and a 15-minute expiry
  ///
  ///
  /// Parameters:
  /// * [tenantIsolationAuditSnapshotCreateDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditSearchSnapshotControllerCreateSnapshot201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditSearchSnapshotControllerCreateSnapshot201Response>>
  auditSearchSnapshotControllerCreateSnapshot({
    required TenantIsolationAuditSnapshotCreateDto
    tenantIsolationAuditSnapshotCreateDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit/search/snapshots';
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
      const _type = FullType(TenantIsolationAuditSnapshotCreateDto);
      _bodyData = _serializers.serialize(
        tenantIsolationAuditSnapshotCreateDto,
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

    AuditSearchSnapshotControllerCreateSnapshot201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditSearchSnapshotControllerCreateSnapshot201Response,
                  ),
                )
                as AuditSearchSnapshotControllerCreateSnapshot201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditSearchSnapshotControllerCreateSnapshot201Response>(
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

  /// Search authorized audit facts: LIVE_KEYSET pages, or SNAPSHOT pages with snapshot_id
  ///
  ///
  /// Parameters:
  /// * [createdFrom] - Earliest created_at (inclusive), ISO 8601
  /// * [createdTo] - Latest created_at (exclusive), ISO 8601
  /// * [actorId] - Acting user id (actor)
  /// * [action] - Exact action, e.g. UPDATE
  /// * [entityType] - Exact resource_type (entity)
  /// * [entityId] - Resource id (entity)
  /// * [schoolId] - School to search. Required for school administrators when they hold more than one school; must be a school they hold a role in. Ignored for the platform operator.
  /// * [tenantId] - Tenant to search. Platform operator only; ignored for school administrators.
  /// * [limit] - Page size (1-100, default 25)
  /// * [cursor] - Authenticated cursor from meta.nextCursor. Bound to GET /audit/search, normalized filters, caller, tenant, school scope, mode, snapshot and expiry. Tampering or replay elsewhere answers PAGE.CURSOR.INVALID (400); restart unsigned legacy traversals.
  /// * [snapshotId] - Snapshot to page through (from POST /audit/search/snapshots). Stored snapshot filters select the cohort; supplied query filters do not change it but are bound to the continuation and must remain unchanged.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditSearchSnapshotControllerSearch200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditSearchSnapshotControllerSearch200Response>>
  auditSearchSnapshotControllerSearch({
    String? createdFrom,
    String? createdTo,
    String? actorId,
    String? action,
    String? entityType,
    String? entityId,
    String? schoolId,
    String? tenantId,
    int? limit = 25,
    String? cursor,
    String? snapshotId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit/search';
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
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(int),
        ),
      if (cursor != null)
        r'cursor': encodeQueryParameter(
          _serializers,
          cursor,
          const FullType(String),
        ),
      if (snapshotId != null)
        r'snapshot_id': encodeQueryParameter(
          _serializers,
          snapshotId,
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

    AuditSearchSnapshotControllerSearch200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditSearchSnapshotControllerSearch200Response,
                  ),
                )
                as AuditSearchSnapshotControllerSearch200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditSearchSnapshotControllerSearch200Response>(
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

  /// Verify an export manifest or a live chain range
  ///
  ///
  /// Parameters:
  /// * [securityAuditVerifyDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AuditVerifyControllerVerify200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AuditVerifyControllerVerify200Response>>
  auditVerifyControllerVerify({
    required SecurityAuditVerifyDto securityAuditVerifyDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/verify';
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
      const _type = FullType(SecurityAuditVerifyDto);
      _bodyData = _serializers.serialize(
        securityAuditVerifyDto,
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

    AuditVerifyControllerVerify200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AuditVerifyControllerVerify200Response,
                  ),
                )
                as AuditVerifyControllerVerify200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AuditVerifyControllerVerify200Response>(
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

  /// Create an audit evidence snapshot (captures the upper sequence)
  ///
  ///
  /// Parameters:
  /// * [securityAuditCreateExportDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [SecurityAuditControllerCreate201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<SecurityAuditControllerCreate201Response>>
  securityAuditControllerCreate({
    required SecurityAuditCreateExportDto securityAuditCreateExportDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/exports';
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
      const _type = FullType(SecurityAuditCreateExportDto);
      _bodyData = _serializers.serialize(
        securityAuditCreateExportDto,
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

    SecurityAuditControllerCreate201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    SecurityAuditControllerCreate201Response,
                  ),
                )
                as SecurityAuditControllerCreate201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<SecurityAuditControllerCreate201Response>(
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

  /// Stream the redacted NDJSON artifact (receipt committed first)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [tenantId] - Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [Uint8List] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<Uint8List>> securityAuditControllerDownload({
    required String id,
    String? tenantId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/exports/{id}/download'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
    final _options = Options(
      method: r'GET',
      responseType: ResponseType.bytes,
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

    Uint8List? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null ? null : rawResponse as Uint8List;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<Uint8List>(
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

  /// Snapshot status, completeness and manifest
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [tenantId] - Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [SecurityAuditControllerCreate201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<SecurityAuditControllerCreate201Response>>
  securityAuditControllerGet({
    required String id,
    String? tenantId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/audit-logs/exports/{id}'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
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

    SecurityAuditControllerCreate201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    SecurityAuditControllerCreate201Response,
                  ),
                )
                as SecurityAuditControllerCreate201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<SecurityAuditControllerCreate201Response>(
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
