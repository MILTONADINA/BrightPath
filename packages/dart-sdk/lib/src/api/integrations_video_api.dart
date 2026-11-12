//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/lms_video_webhook_controller_receive200_response.dart';
import 'package:brightpath_api/src/model/lms_video_webhook_event_dto.dart';
import 'package:brightpath_api/src/model/lms_video_webhook_rejected_dto.dart';

class IntegrationsVideoApi {
  final Dio _dio;

  final Serializers _serializers;

  const IntegrationsVideoApi(this._dio, this._serializers);

  /// Receive a signed provider participation callback
  /// Stores minimized join/leave participation evidence. Never marks attendance. Idempotent by provider event id; a callback for an unreconciled session is held, not applied. Body is the exact signed bytes, at most 16384 bytes.
  ///
  /// Parameters:
  /// * [accountRef] - Opaque provider-account reference (8-64 of A-Z a-z 0-9 _ -).
  /// * [xVideoSandboxTimestamp] - Signed Unix timestamp (seconds); outside the tolerance window is rejected.
  /// * [xVideoSandboxSignature] - Sandbox adapter signature: v1=<hex HMAC-SHA256 of \"<timestamp>.<raw body>\">.
  /// * [lmsVideoWebhookEventDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [LmsVideoWebhookControllerReceive200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<LmsVideoWebhookControllerReceive200Response>>
  lmsVideoWebhookControllerReceive({
    required String accountRef,
    required String xVideoSandboxTimestamp,
    required String xVideoSandboxSignature,
    required LmsVideoWebhookEventDto lmsVideoWebhookEventDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/integrations/video/webhooks/{accountRef}'
        .replaceAll(
          '{'
          r'accountRef'
          '}',
          encodeQueryParameter(
            _serializers,
            accountRef,
            const FullType(String),
          ).toString(),
        );
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'x-video-sandbox-timestamp': xVideoSandboxTimestamp,
        r'x-video-sandbox-signature': xVideoSandboxSignature,
        ...?headers,
      },
      extra: <String, dynamic>{'secure': <Map<String, String>>[], ...?extra},
      contentType: 'application/json',
      validateStatus: validateStatus,
    );

    dynamic _bodyData;

    try {
      const _type = FullType(LmsVideoWebhookEventDto);
      _bodyData = _serializers.serialize(
        lmsVideoWebhookEventDto,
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

    LmsVideoWebhookControllerReceive200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                LmsVideoWebhookControllerReceive200Response,
              ),
            ) as LmsVideoWebhookControllerReceive200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<LmsVideoWebhookControllerReceive200Response>(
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
