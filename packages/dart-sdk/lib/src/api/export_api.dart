//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/export_controller_get_students_json200_response.dart';

class ExportApi {
  final Dio _dio;

  final Serializers _serializers;

  const ExportApi(this._dio, this._serializers);

  /// Get staff data as JSON
  /// BP-EXPORT-001: needs export.generate (deny-by-default), a stated purpose and a recipient verified for it; disabled in release 1. A result stopped at the ceiling answers 200 with X-Export-Completeness: PARTIAL and X-Export-Code: EXPORT.RESULT.PARTIAL.
  ///
  /// Parameters:
  /// * [purpose]
  /// * [recipientId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ExportControllerGetStudentsJson200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ExportControllerGetStudentsJson200Response>>
  exportControllerGetStaffJson({
    required String purpose,
    required String recipientId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/export/staff/json';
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
      r'purpose': encodeQueryParameter(
        _serializers,
        purpose,
        const FullType(String),
      ),
      r'recipient_id': encodeQueryParameter(
        _serializers,
        recipientId,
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

    ExportControllerGetStudentsJson200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ExportControllerGetStudentsJson200Response,
                  ),
                )
                as ExportControllerGetStudentsJson200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ExportControllerGetStudentsJson200Response>(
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

  /// Get students data as JSON
  /// BP-EXPORT-001: needs export.generate (deny-by-default), a stated purpose and a recipient verified for it; disabled in release 1. A result stopped at the ceiling answers 200 with X-Export-Completeness: PARTIAL and X-Export-Code: EXPORT.RESULT.PARTIAL.
  ///
  /// Parameters:
  /// * [purpose]
  /// * [recipientId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ExportControllerGetStudentsJson200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ExportControllerGetStudentsJson200Response>>
  exportControllerGetStudentsJson({
    required String purpose,
    required String recipientId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/export/students/json';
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
      r'purpose': encodeQueryParameter(
        _serializers,
        purpose,
        const FullType(String),
      ),
      r'recipient_id': encodeQueryParameter(
        _serializers,
        recipientId,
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

    ExportControllerGetStudentsJson200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ExportControllerGetStudentsJson200Response,
                  ),
                )
                as ExportControllerGetStudentsJson200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ExportControllerGetStudentsJson200Response>(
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

  /// Export grades in CSV, Excel, or PDF format
  /// Needs export.generate plus ?purpose and a verified ?recipient_id. A result stopped at the ceiling carries X-Export-Completeness: PARTIAL.
  ///
  /// Parameters:
  /// * [format]
  /// * [purpose]
  /// * [recipientId]
  /// * [studentId]
  /// * [termId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future]
  /// Throws [DioException] if API call or serialization fails
  Future<Response<void>> exportGradesControllerExportGrades({
    required String format,
    required String purpose,
    required String recipientId,
    String? studentId,
    String? termId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/export/grades/{format}'.replaceAll(
      '{'
      r'format'
      '}',
      encodeQueryParameter(
        _serializers,
        format,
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
      r'purpose': encodeQueryParameter(
        _serializers,
        purpose,
        const FullType(String),
      ),
      r'recipient_id': encodeQueryParameter(
        _serializers,
        recipientId,
        const FullType(String),
      ),
      if (studentId != null)
        r'studentId': encodeQueryParameter(
          _serializers,
          studentId,
          const FullType(String),
        ),
      if (termId != null)
        r'termId': encodeQueryParameter(
          _serializers,
          termId,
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

    return _response;
  }

  /// Export students in CSV, Excel, or PDF format
  /// Needs export.generate plus ?purpose and a verified ?recipient_id. A result stopped at the ceiling carries X-Export-Completeness: PARTIAL.
  ///
  /// Parameters:
  /// * [format]
  /// * [purpose]
  /// * [recipientId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future]
  /// Throws [DioException] if API call or serialization fails
  Future<Response<void>> exportStudentsControllerExportStudents({
    required String format,
    required String purpose,
    required String recipientId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/export/students/{format}'.replaceAll(
      '{'
      r'format'
      '}',
      encodeQueryParameter(
        _serializers,
        format,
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
      r'purpose': encodeQueryParameter(
        _serializers,
        purpose,
        const FullType(String),
      ),
      r'recipient_id': encodeQueryParameter(
        _serializers,
        recipientId,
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

    return _response;
  }
}
