//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/institution_rules_certification_decision_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_certification_version_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_curriculum_version_dto.dart';
import 'package:brightpath_api/src/model/institution_rules_programmes_controller_append_certification201_response.dart';
import 'package:brightpath_api/src/model/institution_rules_programmes_controller_append_curriculum201_response.dart';
import 'package:brightpath_api/src/model/institution_rules_programmes_controller_list_certification200_response.dart';
import 'package:brightpath_api/src/model/institution_rules_programmes_controller_list_curriculum200_response.dart';
import 'package:brightpath_api/src/model/tvet_certification_decision_controller_record201_response.dart';

class InstitutionRulesProgrammesApi {
  final Dio _dio;

  final Serializers _serializers;

  const InstitutionRulesProgrammesApi(this._dio, this._serializers);

  /// Bind certification to the exact regulator authority and vocabulary versions with a composition rule as data
  ///
  ///
  /// Parameters:
  /// * [id] - TVET programme id
  /// * [idempotencyKey]
  /// * [institutionRulesCertificationVersionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [InstitutionRulesProgrammesControllerAppendCertification201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<InstitutionRulesProgrammesControllerAppendCertification201Response>
  >
  institutionRulesProgrammesControllerAppendCertification({
    required String id,
    required String idempotencyKey,
    required InstitutionRulesCertificationVersionDto
    institutionRulesCertificationVersionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tvet/programmes/{id}/certification-rule-versions'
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
        r'Idempotency-Key': idempotencyKey,
        ...?headers,
      },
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
      const _type = FullType(InstitutionRulesCertificationVersionDto);
      _bodyData = _serializers.serialize(
        institutionRulesCertificationVersionDto,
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

    InstitutionRulesProgrammesControllerAppendCertification201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    InstitutionRulesProgrammesControllerAppendCertification201Response,
                  ),
                )
                as InstitutionRulesProgrammesControllerAppendCertification201Response;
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
      InstitutionRulesProgrammesControllerAppendCertification201Response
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

  /// Append a duration/credit/grading/practical/attachment curriculum rule version
  ///
  ///
  /// Parameters:
  /// * [id] - University programme id
  /// * [idempotencyKey]
  /// * [institutionRulesCurriculumVersionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [InstitutionRulesProgrammesControllerAppendCurriculum201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<InstitutionRulesProgrammesControllerAppendCurriculum201Response>
  >
  institutionRulesProgrammesControllerAppendCurriculum({
    required String id,
    required String idempotencyKey,
    required InstitutionRulesCurriculumVersionDto
    institutionRulesCurriculumVersionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/university/programmes/{id}/curriculum-rule-versions'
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
        r'Idempotency-Key': idempotencyKey,
        ...?headers,
      },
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
      const _type = FullType(InstitutionRulesCurriculumVersionDto);
      _bodyData = _serializers.serialize(
        institutionRulesCurriculumVersionDto,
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

    InstitutionRulesProgrammesControllerAppendCurriculum201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    InstitutionRulesProgrammesControllerAppendCurriculum201Response,
                  ),
                )
                as InstitutionRulesProgrammesControllerAppendCurriculum201Response;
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
      InstitutionRulesProgrammesControllerAppendCurriculum201Response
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

  /// Certification rule version history (keyset, limit &lt;&#x3D; 100)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [organizationId] - Leaf school (ADR-006).
  /// * [limit]
  /// * [cursor] - next_cursor from the previous page.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [InstitutionRulesProgrammesControllerListCertification200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<InstitutionRulesProgrammesControllerListCertification200Response>
  >
  institutionRulesProgrammesControllerListCertification({
    required String id,
    required String organizationId,
    num? limit = 25,
    String? cursor,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tvet/programmes/{id}/certification-rule-versions'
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
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {'type': 'http', 'scheme': 'bearer', 'name': 'supabase-jwt'},
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      r'organization_id': encodeQueryParameter(
        _serializers,
        organizationId,
        const FullType(String),
      ),
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(num),
        ),
      if (cursor != null)
        r'cursor': encodeQueryParameter(
          _serializers,
          cursor,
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

    InstitutionRulesProgrammesControllerListCertification200Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    InstitutionRulesProgrammesControllerListCertification200Response,
                  ),
                )
                as InstitutionRulesProgrammesControllerListCertification200Response;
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
      InstitutionRulesProgrammesControllerListCertification200Response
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

  /// Curriculum rule version history (keyset, limit &lt;&#x3D; 100)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [organizationId] - Leaf school (ADR-006).
  /// * [limit]
  /// * [cursor] - next_cursor from the previous page.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [InstitutionRulesProgrammesControllerListCurriculum200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<InstitutionRulesProgrammesControllerListCurriculum200Response>
  >
  institutionRulesProgrammesControllerListCurriculum({
    required String id,
    required String organizationId,
    num? limit = 25,
    String? cursor,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/university/programmes/{id}/curriculum-rule-versions'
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
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {'type': 'http', 'scheme': 'bearer', 'name': 'supabase-jwt'},
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _queryParameters = <String, dynamic>{
      r'organization_id': encodeQueryParameter(
        _serializers,
        organizationId,
        const FullType(String),
      ),
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(num),
        ),
      if (cursor != null)
        r'cursor': encodeQueryParameter(
          _serializers,
          cursor,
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

    InstitutionRulesProgrammesControllerListCurriculum200Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    InstitutionRulesProgrammesControllerListCurriculum200Response,
                  ),
                )
                as InstitutionRulesProgrammesControllerListCurriculum200Response;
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
      InstitutionRulesProgrammesControllerListCurriculum200Response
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

  /// Decide certification for one assessment under the exact certification rule version of its programme
  ///
  ///
  /// Parameters:
  /// * [id] - Competency assessment id
  /// * [idempotencyKey]
  /// * [institutionRulesCertificationDecisionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TvetCertificationDecisionControllerRecord201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TvetCertificationDecisionControllerRecord201Response>>
  tvetCertificationDecisionControllerRecord({
    required String id,
    required String idempotencyKey,
    required InstitutionRulesCertificationDecisionDto
    institutionRulesCertificationDecisionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path =
        r'/api/v1/tvet/competency-assessments/{id}/certification-decision'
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
        r'Idempotency-Key': idempotencyKey,
        ...?headers,
      },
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
      const _type = FullType(InstitutionRulesCertificationDecisionDto);
      _bodyData = _serializers.serialize(
        institutionRulesCertificationDecisionDto,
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

    TvetCertificationDecisionControllerRecord201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TvetCertificationDecisionControllerRecord201Response,
                  ),
                )
                as TvetCertificationDecisionControllerRecord201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TvetCertificationDecisionControllerRecord201Response>(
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
