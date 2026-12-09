//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_biometric_denied_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_biometric_enrolment_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_biometric_match_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_controller_commit_record201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_controller_submit_signal201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_controller_write_remark200_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_correction_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_record_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_remark_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_signal_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_evidence_controller_enrol_biometric201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_evidence_controller_issue_qr_challenge201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_evidence_controller_match_biometric201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_evidence_controller_revoke_nfc_card201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_evidence_controller_submit_nfc_batch201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_evidence_controller_submit_qr_response201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_nfc_batch_submit_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_nfc_card_revocation_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_qr_challenge_issue_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_qr_response_submit_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_session_batch_draft_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_session_batch_publish_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_session_correction_dto.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_sessions_controller_correct201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_sessions_controller_draft201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_sessions_controller_list200_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_sessions_controller_publish201_response.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_sessions_controller_roster200_response.dart';

class TertiaryAttendanceApi {
  final Dio _dio;

  final Serializers _serializers;

  const TertiaryAttendanceApi(this._dio, this._serializers);

  /// Commit one deliberate attendance decision; receipt time is server-set (FR-006, FR-007)
  ///
  ///
  /// Parameters:
  /// * [id] - Course session id
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Client-generated key bound with body intent_id; same key + different payload answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST
  /// * [tertiaryAttendanceCaptureRecordDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceCaptureControllerCommitRecord201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceCaptureControllerCommitRecord201Response>>
  tertiaryAttendanceCaptureControllerCommitRecord({
    required String id,
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceCaptureRecordDto
    tertiaryAttendanceCaptureRecordDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions/{id}/records'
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
      const _type = FullType(TertiaryAttendanceCaptureRecordDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceCaptureRecordDto,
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

    TertiaryAttendanceCaptureControllerCommitRecord201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceCaptureControllerCommitRecord201Response,
                  ),
                )
                as TertiaryAttendanceCaptureControllerCommitRecord201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceCaptureControllerCommitRecord201Response>(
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

  /// Correct a decision: mandatory reason, appends a superseding version (FR-007)
  ///
  ///
  /// Parameters:
  /// * [id] - Attendance record id
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Client-generated key bound with body intent_id; same key + different payload answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST
  /// * [tertiaryAttendanceCaptureCorrectionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceCaptureControllerCommitRecord201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceCaptureControllerCommitRecord201Response>>
  tertiaryAttendanceCaptureControllerCorrectRecord({
    required String id,
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceCaptureCorrectionDto
    tertiaryAttendanceCaptureCorrectionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/records/{id}/corrections'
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
      const _type = FullType(TertiaryAttendanceCaptureCorrectionDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceCaptureCorrectionDto,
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

    TertiaryAttendanceCaptureControllerCommitRecord201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceCaptureControllerCommitRecord201Response,
                  ),
                )
                as TertiaryAttendanceCaptureControllerCommitRecord201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceCaptureControllerCommitRecord201Response>(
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

  /// Submit a capture signal; stored as evidence only, never a decision (FR-006, FR-010)
  ///
  ///
  /// Parameters:
  /// * [id] - Course session id
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Client-generated key bound with body intent_id; same key + different payload answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST
  /// * [tertiaryAttendanceCaptureSignalDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceCaptureControllerSubmitSignal201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceCaptureControllerSubmitSignal201Response>>
  tertiaryAttendanceCaptureControllerSubmitSignal({
    required String id,
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceCaptureSignalDto
    tertiaryAttendanceCaptureSignalDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions/{id}/signals'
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
      const _type = FullType(TertiaryAttendanceCaptureSignalDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceCaptureSignalDto,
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

    TertiaryAttendanceCaptureControllerSubmitSignal201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceCaptureControllerSubmitSignal201Response,
                  ),
                )
                as TertiaryAttendanceCaptureControllerSubmitSignal201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceCaptureControllerSubmitSignal201Response>(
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

  /// Write a remark for an approved purpose, audience and retention; clinical refused (FR-007)
  ///
  ///
  /// Parameters:
  /// * [id] - Attendance record id
  /// * [idempotencyKey]
  /// * [xIdempotencyKey]
  /// * [idempotencyKey2] - Client-generated key bound with body intent_id; same key + different payload answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST
  /// * [tertiaryAttendanceCaptureRemarkDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceCaptureControllerWriteRemark200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceCaptureControllerWriteRemark200Response>>
  tertiaryAttendanceCaptureControllerWriteRemark({
    required String id,
    required String idempotencyKey,
    required String xIdempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceCaptureRemarkDto
    tertiaryAttendanceCaptureRemarkDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/records/{id}/remark'.replaceAll(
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
      const _type = FullType(TertiaryAttendanceCaptureRemarkDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceCaptureRemarkDto,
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

    TertiaryAttendanceCaptureControllerWriteRemark200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceCaptureControllerWriteRemark200Response,
                  ),
                )
                as TertiaryAttendanceCaptureControllerWriteRemark200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceCaptureControllerWriteRemark200Response>(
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

  /// Biometric enrolment: disabled until every FR-009 prerequisite is approved
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceBiometricEnrolmentDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceEvidenceControllerEnrolBiometric201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<TertiaryAttendanceEvidenceControllerEnrolBiometric201Response>
  >
  tertiaryAttendanceEvidenceControllerEnrolBiometric({
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceBiometricEnrolmentDto
    tertiaryAttendanceBiometricEnrolmentDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/biometrics/enrolments';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceBiometricEnrolmentDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceBiometricEnrolmentDto,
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

    TertiaryAttendanceEvidenceControllerEnrolBiometric201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceEvidenceControllerEnrolBiometric201Response,
                  ),
                )
                as TertiaryAttendanceEvidenceControllerEnrolBiometric201Response;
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
      TertiaryAttendanceEvidenceControllerEnrolBiometric201Response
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

  /// Issue a short-lived, session- and offering-bound QR challenge (FR-011)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceQrChallengeIssueDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response>
  >
  tertiaryAttendanceEvidenceControllerIssueQrChallenge({
    required String id,
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceQrChallengeIssueDto
    tertiaryAttendanceQrChallengeIssueDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions/{id}/qr-challenges'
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
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceQrChallengeIssueDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceQrChallengeIssueDto,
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

    TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response,
                  ),
                )
                as TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response;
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
      TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response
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

  /// Biometric match: disabled; a match is separate evidence and never commits attendance (FR-009)
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceBiometricMatchDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceEvidenceControllerMatchBiometric201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<TertiaryAttendanceEvidenceControllerMatchBiometric201Response>
  >
  tertiaryAttendanceEvidenceControllerMatchBiometric({
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceBiometricMatchDto
    tertiaryAttendanceBiometricMatchDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/biometrics/matches';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceBiometricMatchDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceBiometricMatchDto,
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

    TertiaryAttendanceEvidenceControllerMatchBiometric201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceEvidenceControllerMatchBiometric201Response,
                  ),
                )
                as TertiaryAttendanceEvidenceControllerMatchBiometric201Response;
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
      TertiaryAttendanceEvidenceControllerMatchBiometric201Response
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

  /// Revoke a lost or shared NFC card immediately; prior evidence retained (FR-012)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceNfcCardRevocationDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceEvidenceControllerRevokeNfcCard201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceEvidenceControllerRevokeNfcCard201Response>>
  tertiaryAttendanceEvidenceControllerRevokeNfcCard({
    required String id,
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceNfcCardRevocationDto
    tertiaryAttendanceNfcCardRevocationDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/nfc/cards/{id}/revocations'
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
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceNfcCardRevocationDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceNfcCardRevocationDto,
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

    TertiaryAttendanceEvidenceControllerRevokeNfcCard201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceEvidenceControllerRevokeNfcCard201Response,
                  ),
                )
                as TertiaryAttendanceEvidenceControllerRevokeNfcCard201Response;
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
      TertiaryAttendanceEvidenceControllerRevokeNfcCard201Response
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

  /// Submit an attested NFC reader batch; ordered by device sequence, commits no mark (FR-012)
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceNfcBatchSubmitDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceEvidenceControllerSubmitNfcBatch201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<TertiaryAttendanceEvidenceControllerSubmitNfcBatch201Response>
  >
  tertiaryAttendanceEvidenceControllerSubmitNfcBatch({
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceNfcBatchSubmitDto
    tertiaryAttendanceNfcBatchSubmitDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/nfc/batches';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceNfcBatchSubmitDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceNfcBatchSubmitDto,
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

    TertiaryAttendanceEvidenceControllerSubmitNfcBatch201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceEvidenceControllerSubmitNfcBatch201Response,
                  ),
                )
                as TertiaryAttendanceEvidenceControllerSubmitNfcBatch201Response;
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
      TertiaryAttendanceEvidenceControllerSubmitNfcBatch201Response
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

  /// Submit a one-use QR response; becomes reviewed evidence at most, never presence (FR-011)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceQrResponseSubmitDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceEvidenceControllerSubmitQrResponse201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<
    Response<TertiaryAttendanceEvidenceControllerSubmitQrResponse201Response>
  >
  tertiaryAttendanceEvidenceControllerSubmitQrResponse({
    required String id,
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceQrResponseSubmitDto
    tertiaryAttendanceQrResponseSubmitDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions/{id}/qr-responses'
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
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceQrResponseSubmitDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceQrResponseSubmitDto,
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

    TertiaryAttendanceEvidenceControllerSubmitQrResponse201Response?
    _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceEvidenceControllerSubmitQrResponse201Response,
                  ),
                )
                as TertiaryAttendanceEvidenceControllerSubmitQrResponse201Response;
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
      TertiaryAttendanceEvidenceControllerSubmitQrResponse201Response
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

  /// Correct or cancel a session through the approved session policy
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceSessionCorrectionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceSessionsControllerCorrect201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceSessionsControllerCorrect201Response>>
  tertiaryAttendanceSessionsControllerCorrect({
    required String id,
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceSessionCorrectionDto
    tertiaryAttendanceSessionCorrectionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions/{id}/corrections'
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
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceSessionCorrectionDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceSessionCorrectionDto,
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

    TertiaryAttendanceSessionsControllerCorrect201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceSessionsControllerCorrect201Response,
                  ),
                )
                as TertiaryAttendanceSessionsControllerCorrect201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceSessionsControllerCorrect201Response>(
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

  /// Draft an immutable session batch for one offering, period and timetable version
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceSessionBatchDraftDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceSessionsControllerDraft201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceSessionsControllerDraft201Response>>
  tertiaryAttendanceSessionsControllerDraft({
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceSessionBatchDraftDto
    tertiaryAttendanceSessionBatchDraftDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/session-batches';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'idempotency-key': idempotencyKey,
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceSessionBatchDraftDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceSessionBatchDraftDto,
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

    TertiaryAttendanceSessionsControllerDraft201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceSessionsControllerDraft201Response,
                  ),
                )
                as TertiaryAttendanceSessionsControllerDraft201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceSessionsControllerDraft201Response>(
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

  /// List current published session versions (keyset, default 25, max 100)
  ///
  ///
  /// Parameters:
  /// * [organizationId] - ADR-006 school leaf
  /// * [after] - Opaque keyset cursor
  /// * [limit]
  /// * [offeringId]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceSessionsControllerList200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceSessionsControllerList200Response>>
  tertiaryAttendanceSessionsControllerList({
    required String organizationId,
    String? after,
    num? limit = 25,
    String? offeringId,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions';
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
      if (after != null)
        r'after': encodeQueryParameter(
          _serializers,
          after,
          const FullType(String),
        ),
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
          const FullType(num),
        ),
      if (offeringId != null)
        r'offering_id': encodeQueryParameter(
          _serializers,
          offeringId,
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

    TertiaryAttendanceSessionsControllerList200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceSessionsControllerList200Response,
                  ),
                )
                as TertiaryAttendanceSessionsControllerList200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceSessionsControllerList200Response>(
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

  /// Publish a drafted batch; the prior live version is retained as superseded
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey]
  /// * [idempotencyKey2]
  /// * [tertiaryAttendanceSessionBatchPublishDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceSessionsControllerPublish201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceSessionsControllerPublish201Response>>
  tertiaryAttendanceSessionsControllerPublish({
    required String id,
    required String idempotencyKey,
    required String idempotencyKey2,
    required TertiaryAttendanceSessionBatchPublishDto
    tertiaryAttendanceSessionBatchPublishDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/session-batches/{id}/publish'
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
        r'Idempotency-Key': idempotencyKey2,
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
      const _type = FullType(TertiaryAttendanceSessionBatchPublishDto);
      _bodyData = _serializers.serialize(
        tertiaryAttendanceSessionBatchPublishDto,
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

    TertiaryAttendanceSessionsControllerPublish201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceSessionsControllerPublish201Response,
                  ),
                )
                as TertiaryAttendanceSessionsControllerPublish201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceSessionsControllerPublish201Response>(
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

  /// Open a session roster stamped with roster and policy versions
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [organizationId] - ADR-006 school leaf
  /// * [after] - Opaque keyset cursor
  /// * [limit]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [TertiaryAttendanceSessionsControllerRoster200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<TertiaryAttendanceSessionsControllerRoster200Response>>
  tertiaryAttendanceSessionsControllerRoster({
    required String id,
    required String organizationId,
    String? after,
    num? limit = 25,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/tertiary/attendance/sessions/{id}/roster'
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
      if (after != null)
        r'after': encodeQueryParameter(
          _serializers,
          after,
          const FullType(String),
        ),
      if (limit != null)
        r'limit': encodeQueryParameter(
          _serializers,
          limit,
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

    TertiaryAttendanceSessionsControllerRoster200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    TertiaryAttendanceSessionsControllerRoster200Response,
                  ),
                )
                as TertiaryAttendanceSessionsControllerRoster200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<TertiaryAttendanceSessionsControllerRoster200Response>(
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
