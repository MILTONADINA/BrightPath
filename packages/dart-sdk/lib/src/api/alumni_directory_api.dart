//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/alumni_directory_disclosure_policy_controller_list200_response.dart';
import 'package:brightpath_api/src/model/alumni_directory_disclosure_policy_controller_propose201_response.dart';
import 'package:brightpath_api/src/model/alumni_directory_export_dto.dart';
import 'package:brightpath_api/src/model/alumni_directory_mentorship_controller_count200_response.dart';
import 'package:brightpath_api/src/model/alumni_directory_mentorship_controller_lookup200_response.dart';
import 'package:brightpath_api/src/model/alumni_directory_mentorship_controller_search200_response.dart';
import 'package:brightpath_api/src/model/disclosure_draft_dto.dart';
import 'package:brightpath_api/src/model/policy_decision_dto.dart';
import 'package:built_collection/built_collection.dart';

class AlumniDirectoryApi {
  final Dio _dio;

  final Serializers _serializers;

  const AlumniDirectoryApi(this._dio, this._serializers);

  /// Drafts and publications (keyset, &lt;&#x3D;100)
  ///
  ///
  /// Parameters:
  /// * [limit]
  /// * [after]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniDirectoryDisclosurePolicyControllerList200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniDirectoryDisclosurePolicyControllerList200Response>>
      alumniDirectoryDisclosurePolicyControllerList({
    num? limit = 25,
    String? after,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory-disclosure-policies';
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
            encodeQueryParameter(_serializers, after, const FullType(String)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AlumniDirectoryDisclosurePolicyControllerList200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AlumniDirectoryDisclosurePolicyControllerList200Response),
            ) as AlumniDirectoryDisclosurePolicyControllerList200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniDirectoryDisclosurePolicyControllerList200Response>(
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

  /// Draft a disclosure-policy version
  ///
  ///
  /// Parameters:
  /// * [disclosureDraftDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniDirectoryDisclosurePolicyControllerPropose201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniDirectoryDisclosurePolicyControllerPropose201Response>>
      alumniDirectoryDisclosurePolicyControllerPropose({
    required DisclosureDraftDto disclosureDraftDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory-disclosure-policies';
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
      const _type = FullType(DisclosureDraftDto);
      _bodyData =
          _serializers.serialize(disclosureDraftDto, specifiedType: _type);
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

    AlumniDirectoryDisclosurePolicyControllerPropose201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AlumniDirectoryDisclosurePolicyControllerPropose201Response),
            ) as AlumniDirectoryDisclosurePolicyControllerPropose201Response;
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
        AlumniDirectoryDisclosurePolicyControllerPropose201Response>(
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

  /// Publish a draft as a named approver
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [policyDecisionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniDirectoryDisclosurePolicyControllerPropose201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniDirectoryDisclosurePolicyControllerPropose201Response>>
      alumniDirectoryDisclosurePolicyControllerPublish({
    required String id,
    required PolicyDecisionDto policyDecisionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory-disclosure-policies/{id}/publish'
        .replaceAll(
            '{' r'id' '}',
            encodeQueryParameter(_serializers, id, const FullType(String))
                .toString());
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
      const _type = FullType(PolicyDecisionDto);
      _bodyData =
          _serializers.serialize(policyDecisionDto, specifiedType: _type);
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

    AlumniDirectoryDisclosurePolicyControllerPropose201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AlumniDirectoryDisclosurePolicyControllerPropose201Response),
            ) as AlumniDirectoryDisclosurePolicyControllerPropose201Response;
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
        AlumniDirectoryDisclosurePolicyControllerPropose201Response>(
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

  /// Count under the same disclosure policy as rows
  ///
  ///
  /// Parameters:
  /// * [purpose]
  /// * [graduationYear] - Graduation years (exact)
  /// * [programme] - Programmes (exact, case-insensitive)
  /// * [industry] - Industries (exact, case-insensitive)
  /// * [employer] - Employers (exact, case-insensitive)
  /// * [locationCountry] - ISO country codes
  /// * [mentorshipAvailability] - Mentorship availability (AVAILABLE)
  /// * [limit]
  /// * [after] - Opaque keyset cursor
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniDirectoryMentorshipControllerCount200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniDirectoryMentorshipControllerCount200Response>>
      alumniDirectoryMentorshipControllerCount({
    String? purpose = 'DIRECTORY',
    BuiltList<String>? graduationYear,
    BuiltList<String>? programme,
    BuiltList<String>? industry,
    BuiltList<String>? employer,
    BuiltList<String>? locationCountry,
    BuiltList<String>? mentorshipAvailability,
    num? limit = 25,
    String? after,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory/count';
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
      if (purpose != null)
        r'purpose':
            encodeQueryParameter(_serializers, purpose, const FullType(String)),
      if (graduationYear != null)
        r'graduationYear': encodeCollectionQueryParameter<String>(
          _serializers,
          graduationYear,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (programme != null)
        r'programme': encodeCollectionQueryParameter<String>(
          _serializers,
          programme,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (industry != null)
        r'industry': encodeCollectionQueryParameter<String>(
          _serializers,
          industry,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (employer != null)
        r'employer': encodeCollectionQueryParameter<String>(
          _serializers,
          employer,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (locationCountry != null)
        r'locationCountry': encodeCollectionQueryParameter<String>(
          _serializers,
          locationCountry,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (mentorshipAvailability != null)
        r'mentorshipAvailability': encodeCollectionQueryParameter<String>(
          _serializers,
          mentorshipAvailability,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (after != null)
        r'after':
            encodeQueryParameter(_serializers, after, const FullType(String)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AlumniDirectoryMentorshipControllerCount200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AlumniDirectoryMentorshipControllerCount200Response),
            ) as AlumniDirectoryMentorshipControllerCount200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniDirectoryMentorshipControllerCount200Response>(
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

  /// Export under the same policy (disabled: OWNER-EXPORT-001)
  ///
  ///
  /// Parameters:
  /// * [alumniDirectoryExportDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future]
  /// Throws [DioException] if API call or serialization fails
  Future<Response<void>> alumniDirectoryMentorshipControllerExport({
    required AlumniDirectoryExportDto alumniDirectoryExportDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory/exports';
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
      const _type = FullType(AlumniDirectoryExportDto);
      _bodyData = _serializers.serialize(alumniDirectoryExportDto,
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

    return _response;
  }

  /// Direct lookup of published fields (404 when hidden)
  ///
  ///
  /// Parameters:
  /// * [profileId]
  /// * [purpose]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniDirectoryMentorshipControllerLookup200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniDirectoryMentorshipControllerLookup200Response>>
      alumniDirectoryMentorshipControllerLookup({
    required String profileId,
    String? purpose = 'DIRECTORY',
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory/{profileId}'.replaceAll(
        '{' r'profileId' '}',
        encodeQueryParameter(_serializers, profileId, const FullType(String))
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
      if (purpose != null)
        r'purpose':
            encodeQueryParameter(_serializers, purpose, const FullType(String)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AlumniDirectoryMentorshipControllerLookup200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AlumniDirectoryMentorshipControllerLookup200Response),
            ) as AlumniDirectoryMentorshipControllerLookup200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniDirectoryMentorshipControllerLookup200Response>(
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

  /// Search published alumni fields (keyset, &lt;&#x3D;100)
  ///
  ///
  /// Parameters:
  /// * [purpose]
  /// * [graduationYear] - Graduation years (exact)
  /// * [programme] - Programmes (exact, case-insensitive)
  /// * [industry] - Industries (exact, case-insensitive)
  /// * [employer] - Employers (exact, case-insensitive)
  /// * [locationCountry] - ISO country codes
  /// * [mentorshipAvailability] - Mentorship availability (AVAILABLE)
  /// * [limit]
  /// * [after] - Opaque keyset cursor
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniDirectoryMentorshipControllerSearch200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniDirectoryMentorshipControllerSearch200Response>>
      alumniDirectoryMentorshipControllerSearch({
    String? purpose = 'DIRECTORY',
    BuiltList<String>? graduationYear,
    BuiltList<String>? programme,
    BuiltList<String>? industry,
    BuiltList<String>? employer,
    BuiltList<String>? locationCountry,
    BuiltList<String>? mentorshipAvailability,
    num? limit = 25,
    String? after,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/directory';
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
      if (purpose != null)
        r'purpose':
            encodeQueryParameter(_serializers, purpose, const FullType(String)),
      if (graduationYear != null)
        r'graduationYear': encodeCollectionQueryParameter<String>(
          _serializers,
          graduationYear,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (programme != null)
        r'programme': encodeCollectionQueryParameter<String>(
          _serializers,
          programme,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (industry != null)
        r'industry': encodeCollectionQueryParameter<String>(
          _serializers,
          industry,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (employer != null)
        r'employer': encodeCollectionQueryParameter<String>(
          _serializers,
          employer,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (locationCountry != null)
        r'locationCountry': encodeCollectionQueryParameter<String>(
          _serializers,
          locationCountry,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (mentorshipAvailability != null)
        r'mentorshipAvailability': encodeCollectionQueryParameter<String>(
          _serializers,
          mentorshipAvailability,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
        ),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (after != null)
        r'after':
            encodeQueryParameter(_serializers, after, const FullType(String)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AlumniDirectoryMentorshipControllerSearch200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AlumniDirectoryMentorshipControllerSearch200Response),
            ) as AlumniDirectoryMentorshipControllerSearch200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniDirectoryMentorshipControllerSearch200Response>(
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
