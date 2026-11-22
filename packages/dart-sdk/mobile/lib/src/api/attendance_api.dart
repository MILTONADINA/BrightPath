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
import 'package:brightpath_mobile_api/src/model/commit_configured_session_dto.dart';

class AttendanceApi {
  final Dio _dio;

  final Serializers _serializers;

  const AttendanceApi(this._dio, this._serializers);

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
  /// Returns a [Future]
  /// Throws [DioException] if API call or serialization fails
  Future<Response<void>> attendanceConfiguredCommitControllerCommit({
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

    return _response;
  }
}
