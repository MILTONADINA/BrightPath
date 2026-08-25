//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/confirm_upload_dto.dart';
import 'package:brightpath_api/src/model/files_controller_confirm_upload201_response.dart';
import 'package:brightpath_api/src/model/files_controller_request_upload_url200_response.dart';
import 'package:brightpath_api/src/model/request_upload_url_dto.dart';

class FilesApi {
  final Dio _dio;

  final Serializers _serializers;

  const FilesApi(this._dio, this._serializers);

  /// Confirm a completed file upload
  /// After the client has uploaded the file to the presigned URL, call this endpoint to verify the file exists in storage and register its metadata.
  ///
  /// Parameters:
  /// * [confirmUploadDto]
  /// * [xSyncUserID] - Original durable-queue owner. When supplied, it must match the authenticated JWT subject.
  /// * [xTenantID] - Original durable-queue tenant. When supplied, it must match the authenticated JWT tenant.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [FilesControllerConfirmUpload201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<FilesControllerConfirmUpload201Response>>
  filesControllerConfirmUpload({
    required ConfirmUploadDto confirmUploadDto,
    String? xSyncUserID,
    String? xTenantID,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/files/confirm';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        if (xSyncUserID != null) r'X-Sync-User-ID': xSyncUserID,
        if (xTenantID != null) r'X-Tenant-ID': xTenantID,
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
      const _type = FullType(ConfirmUploadDto);
      _bodyData = _serializers.serialize(
        confirmUploadDto,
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

    FilesControllerConfirmUpload201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    FilesControllerConfirmUpload201Response,
                  ),
                )
                as FilesControllerConfirmUpload201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<FilesControllerConfirmUpload201Response>(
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

  /// Request a presigned upload URL
  /// Validates file constraints (size, MIME type) for the given category and returns a presigned URL the client should PUT the file to.
  ///
  /// Parameters:
  /// * [requestUploadUrlDto]
  /// * [xSyncUserID] - Original durable-queue owner. When supplied, it must match the authenticated JWT subject.
  /// * [xTenantID] - Original durable-queue tenant. When supplied, it must match the authenticated JWT tenant.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [FilesControllerRequestUploadUrl200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<FilesControllerRequestUploadUrl200Response>>
  filesControllerRequestUploadUrl({
    required RequestUploadUrlDto requestUploadUrlDto,
    String? xSyncUserID,
    String? xTenantID,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/files/upload-url';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        if (xSyncUserID != null) r'X-Sync-User-ID': xSyncUserID,
        if (xTenantID != null) r'X-Tenant-ID': xTenantID,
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
      const _type = FullType(RequestUploadUrlDto);
      _bodyData = _serializers.serialize(
        requestUploadUrlDto,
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

    FilesControllerRequestUploadUrl200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    FilesControllerRequestUploadUrl200Response,
                  ),
                )
                as FilesControllerRequestUploadUrl200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<FilesControllerRequestUploadUrl200Response>(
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

  /// Soft-delete a file
  /// Marks a file as deleted and hides it from every read path. The stored object is destroyed by the scheduled purge job 30 days later, so a file deleted by mistake is recoverable until then. After the purge the bytes and the metadata row are both gone permanently.
  ///
  /// Parameters:
  /// * [id] - File UUID
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future]
  /// Throws [DioException] if API call or serialization fails
  Future<Response<void>> filesManagementControllerDeleteFile({
    required String id,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/files/{id}'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
    final _options = Options(
      method: r'DELETE',
      headers: <String, dynamic>{...?headers},
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {'type': 'http', 'scheme': 'bearer', 'name': 'supabase-jwt'},
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    return _response;
  }

  /// Get file metadata by ID
  /// Returns metadata for a file record. The file must belong to the requesting tenant.
  ///
  /// Parameters:
  /// * [id] - File UUID
  /// * [xSyncUserID] - Original durable-queue owner. When supplied, it must match the authenticated JWT subject.
  /// * [xTenantID] - Original durable-queue tenant. When supplied, it must match the authenticated JWT tenant.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [FilesControllerConfirmUpload201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<FilesControllerConfirmUpload201Response>>
  filesManagementControllerGetFile({
    required String id,
    String? xSyncUserID,
    String? xTenantID,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/files/{id}'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
    );
    final _options = Options(
      method: r'GET',
      headers: <String, dynamic>{
        if (xSyncUserID != null) r'X-Sync-User-ID': xSyncUserID,
        if (xTenantID != null) r'X-Tenant-ID': xTenantID,
        ...?headers,
      },
      extra: <String, dynamic>{
        'secure': <Map<String, String>>[
          {'type': 'http', 'scheme': 'bearer', 'name': 'supabase-jwt'},
        ],
        ...?extra,
      },
      validateStatus: validateStatus,
    );

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    FilesControllerConfirmUpload201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    FilesControllerConfirmUpload201Response,
                  ),
                )
                as FilesControllerConfirmUpload201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<FilesControllerConfirmUpload201Response>(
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
