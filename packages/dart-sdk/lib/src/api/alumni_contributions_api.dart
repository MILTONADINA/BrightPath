//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/alumni_service_contribution_complete_dto.dart';
import 'package:brightpath_api/src/model/alumni_service_contribution_intent_dto.dart';
import 'package:brightpath_api/src/model/alumni_service_contribution_schedule_dto.dart';
import 'package:brightpath_api/src/model/alumni_service_contributions_controller_accept200_response.dart';
import 'package:brightpath_api/src/model/alumni_service_contributions_controller_complete200_response.dart';
import 'package:brightpath_api/src/model/alumni_service_contributions_controller_schedule200_response.dart';

class AlumniContributionsApi {
  final Dio _dio;

  final Serializers _serializers;

  const AlumniContributionsApi(this._dio, this._serializers);

  /// Accept an engagement offer as a conflict-checked actor (alumni.contribution.accept)
  ///
  ///
  /// Parameters:
  /// * [id] - Engagement contribution family id
  /// * [alumniServiceContributionIntentDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniServiceContributionsControllerAccept200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniServiceContributionsControllerAccept200Response>>
  alumniServiceContributionsControllerAccept({
    required String id,
    required AlumniServiceContributionIntentDto
    alumniServiceContributionIntentDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/contributions/{id}/engagement/accept'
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
      const _type = FullType(AlumniServiceContributionIntentDto);
      _bodyData = _serializers.serialize(
        alumniServiceContributionIntentDto,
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

    AlumniServiceContributionsControllerAccept200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AlumniServiceContributionsControllerAccept200Response,
                  ),
                )
                as AlumniServiceContributionsControllerAccept200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniServiceContributionsControllerAccept200Response>(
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

  /// Record independent completion evidence (alumni.contribution.verify)
  ///
  ///
  /// Parameters:
  /// * [id] - Engagement contribution family id
  /// * [alumniServiceContributionCompleteDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniServiceContributionsControllerComplete200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniServiceContributionsControllerComplete200Response>>
  alumniServiceContributionsControllerComplete({
    required String id,
    required AlumniServiceContributionCompleteDto
    alumniServiceContributionCompleteDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/contributions/{id}/engagement/complete'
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
      const _type = FullType(AlumniServiceContributionCompleteDto);
      _bodyData = _serializers.serialize(
        alumniServiceContributionCompleteDto,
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

    AlumniServiceContributionsControllerComplete200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AlumniServiceContributionsControllerComplete200Response,
                  ),
                )
                as AlumniServiceContributionsControllerComplete200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniServiceContributionsControllerComplete200Response>(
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

  /// Schedule an accepted engagement offer (alumni.contribution.schedule)
  ///
  ///
  /// Parameters:
  /// * [id] - Engagement contribution family id
  /// * [alumniServiceContributionScheduleDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AlumniServiceContributionsControllerSchedule200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AlumniServiceContributionsControllerSchedule200Response>>
  alumniServiceContributionsControllerSchedule({
    required String id,
    required AlumniServiceContributionScheduleDto
    alumniServiceContributionScheduleDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/alumni/contributions/{id}/engagement/schedule'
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
      const _type = FullType(AlumniServiceContributionScheduleDto);
      _bodyData = _serializers.serialize(
        alumniServiceContributionScheduleDto,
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

    AlumniServiceContributionsControllerSchedule200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    AlumniServiceContributionsControllerSchedule200Response,
                  ),
                )
                as AlumniServiceContributionsControllerSchedule200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AlumniServiceContributionsControllerSchedule200Response>(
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
