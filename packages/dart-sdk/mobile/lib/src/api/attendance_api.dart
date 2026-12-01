//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

// OpenAPI Generator 7.20.0 imports JsonObject for every API, including APIs
// whose response is void. Keep the official template output analyzable without
// hand-editing the generated Dart file.
// ignore: unused_import
import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';

import 'package:dio/dio.dart';

import 'package:brightpath_mobile_api/src/api_util.dart';
import 'package:brightpath_mobile_api/src/model/attendance_commit_read_controller_committed200_response.dart';
import 'package:brightpath_mobile_api/src/model/attendance_configured_commit_controller_commit201_response.dart';
import 'package:brightpath_mobile_api/src/model/commit_configured_session_dto.dart';

class AttendanceApi {
  final Dio _dio;

  final Serializers _serializers;

  const AttendanceApi(this._dio, this._serializers);

  /// The session&#39;s committed register: commit_id and each learner&#39;s current version_no (max 100 marks per page)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [limit]
  /// * [after] - Opaque integrity-bound nextCursor for the same endpoint, filters, tenant and school
  /// * [includeHistory] - When true each mark also lists every version (1 = the commit mark, n = correction n)
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AttendanceCommitReadControllerCommitted200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AttendanceCommitReadControllerCommitted200Response>>
      attendanceCommitReadControllerCommitted({
    required String id,
    num? limit = 50,
    String? after,
    bool? includeHistory = false,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/attendance/configured-sessions/{id}/commit'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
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
            encodeQueryParameter(_serializers, after, const FullType(String)),
      if (includeHistory != null)
        r'include_history': encodeQueryParameter(
            _serializers, includeHistory, const FullType(bool)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AttendanceCommitReadControllerCommitted200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AttendanceCommitReadControllerCommitted200Response),
            ) as AttendanceCommitReadControllerCommitted200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AttendanceCommitReadControllerCommitted200Response>(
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

  /// Commit a configured session: every roster learner marked explicitly, idempotent by intent_id
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [commitConfiguredSessionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AttendanceConfiguredCommitControllerCommit201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AttendanceConfiguredCommitControllerCommit201Response>>
      attendanceConfiguredCommitControllerCommit({
    required String id,
    required CommitConfiguredSessionDto commitConfiguredSessionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/attendance/configured-sessions/{id}/commits'.replaceAll(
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
      const _type = FullType(CommitConfiguredSessionDto);
      _bodyData = _serializers.serialize(commitConfiguredSessionDto,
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

    AttendanceConfiguredCommitControllerCommit201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AttendanceConfiguredCommitControllerCommit201Response),
            ) as AttendanceConfiguredCommitControllerCommit201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AttendanceConfiguredCommitControllerCommit201Response>(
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
