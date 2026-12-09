//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/report_datasets_controller_anonymized_attendance200_response.dart';
import 'package:brightpath_api/src/model/report_datasets_controller_attendance200_response.dart';
import 'package:brightpath_api/src/model/report_datasets_controller_class_performance200_response.dart';

class ReportDatasetsApi {
  final Dio _dio;

  final Serializers _serializers;

  const ReportDatasetsApi(this._dio, this._serializers);

  /// Get an anonymized class attendance distribution (FR-009; requires an independently reviewed disclosure analysis)
  ///
  ///
  /// Parameters:
  /// * [classSectionId] - Class section whose current roster is being reported
  /// * [startDate] - Inclusive first attendance calendar day (YYYY-MM-DD)
  /// * [endDate] - Inclusive last attendance calendar day (YYYY-MM-DD)
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ReportDatasetsControllerAnonymizedAttendance200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ReportDatasetsControllerAnonymizedAttendance200Response>>
  reportDatasetsControllerAnonymizedAttendance({
    required String classSectionId,
    required String startDate,
    required String endDate,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/analytics/reports/attendance/anonymized';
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
      r'classSectionId': encodeQueryParameter(
        _serializers,
        classSectionId,
        const FullType(String),
      ),
      r'startDate': encodeQueryParameter(
        _serializers,
        startDate,
        const FullType(String),
      ),
      r'endDate': encodeQueryParameter(
        _serializers,
        endDate,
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

    ReportDatasetsControllerAnonymizedAttendance200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ReportDatasetsControllerAnonymizedAttendance200Response,
                  ),
                )
                as ReportDatasetsControllerAnonymizedAttendance200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ReportDatasetsControllerAnonymizedAttendance200Response>(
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

  /// Get a complete class attendance report for a bounded date range
  ///
  ///
  /// Parameters:
  /// * [classSectionId] - Class section whose current roster is being reported
  /// * [startDate] - Inclusive first attendance calendar day (YYYY-MM-DD)
  /// * [endDate] - Inclusive last attendance calendar day (YYYY-MM-DD)
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ReportDatasetsControllerAttendance200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ReportDatasetsControllerAttendance200Response>>
  reportDatasetsControllerAttendance({
    required String classSectionId,
    required String startDate,
    required String endDate,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/analytics/reports/attendance';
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
      r'classSectionId': encodeQueryParameter(
        _serializers,
        classSectionId,
        const FullType(String),
      ),
      r'startDate': encodeQueryParameter(
        _serializers,
        startDate,
        const FullType(String),
      ),
      r'endDate': encodeQueryParameter(
        _serializers,
        endDate,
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

    ReportDatasetsControllerAttendance200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ReportDatasetsControllerAttendance200Response,
                  ),
                )
                as ReportDatasetsControllerAttendance200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ReportDatasetsControllerAttendance200Response>(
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

  /// Get complete class performance for one academic year
  ///
  ///
  /// Parameters:
  /// * [classSectionId] - Class section whose performance is being reported
  /// * [academicYearId] - Academic year that owns the included terms and enrollments
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ReportDatasetsControllerClassPerformance200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ReportDatasetsControllerClassPerformance200Response>>
  reportDatasetsControllerClassPerformance({
    required String classSectionId,
    required String academicYearId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/analytics/reports/class-performance';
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
      r'classSectionId': encodeQueryParameter(
        _serializers,
        classSectionId,
        const FullType(String),
      ),
      r'academicYearId': encodeQueryParameter(
        _serializers,
        academicYearId,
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

    ReportDatasetsControllerClassPerformance200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ReportDatasetsControllerClassPerformance200Response,
                  ),
                )
                as ReportDatasetsControllerClassPerformance200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ReportDatasetsControllerClassPerformance200Response>(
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
