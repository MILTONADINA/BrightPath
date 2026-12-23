//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/asset_journey_acceptance_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_acknowledgement_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_acquisition_controller_activate_class201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_acquisition_controller_commit201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_acquisition_controller_list_advisories200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_acquisition_controller_receive201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_alerts_controller_list200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_class_activation_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_commitment_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_controller_acknowledge201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_controller_handover201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_controller_reserve201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_custody_controller_transition201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_approval_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_controller_approve201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_controller_complete201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_controller_request201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_controller_reverse201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_correction_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_evidence_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_request_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_reversal_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_fault_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_handover_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_maintenance_controller_accept201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_maintenance_controller_issue201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_maintenance_controller_report_fault201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_receipt_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_custody200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_maintenance200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_missing200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_register200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_scan201_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_stock200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reports_controller_valuation200_response.dart';
import 'package:brightpath_api/src/model/asset_journey_reservation_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_scan_batch_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_transition_dto.dart';
import 'package:brightpath_api/src/model/asset_journey_work_order_dto.dart';
import 'package:built_collection/built_collection.dart';

class AssetJourneysApi {
  final Dio _dio;

  final Serializers _serializers;

  const AssetJourneysApi(this._dio, this._serializers);

  /// Record the operating inputs that activate an asset class
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyClassActivationDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyAcquisitionControllerActivateClass201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyAcquisitionControllerActivateClass201Response>>
      assetJourneyAcquisitionControllerActivateClass({
    required String idempotencyKey,
    required AssetJourneyClassActivationDto assetJourneyClassActivationDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/class-activations';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyClassActivationDto);
      _bodyData = _serializers.serialize(assetJourneyClassActivationDto,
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

    AssetJourneyAcquisitionControllerActivateClass201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyAcquisitionControllerActivateClass201Response),
            ) as AssetJourneyAcquisitionControllerActivateClass201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyAcquisitionControllerActivateClass201Response>(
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

  /// Record an exact purchase commitment (no payment effect)
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyCommitmentDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyAcquisitionControllerCommit201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyAcquisitionControllerCommit201Response>>
      assetJourneyAcquisitionControllerCommit({
    required String id,
    required String idempotencyKey,
    required AssetJourneyCommitmentDto assetJourneyCommitmentDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/finance/procurement/requisitions/{id}/commitments'
        .replaceAll(
            '{' r'id' '}',
            encodeQueryParameter(_serializers, id, const FullType(String))
                .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyCommitmentDto);
      _bodyData = _serializers.serialize(assetJourneyCommitmentDto,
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

    AssetJourneyAcquisitionControllerCommit201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyAcquisitionControllerCommit201Response),
            ) as AssetJourneyAcquisitionControllerCommit201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyAcquisitionControllerCommit201Response>(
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

  /// List replenishment advisories (no ordering effect)
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyAcquisitionControllerListAdvisories200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyAcquisitionControllerListAdvisories200Response>>
      assetJourneyAcquisitionControllerListAdvisories({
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
    final _path = r'/api/v1/assets/stores/advisories';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AssetJourneyAcquisitionControllerListAdvisories200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyAcquisitionControllerListAdvisories200Response),
            ) as AssetJourneyAcquisitionControllerListAdvisories200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyAcquisitionControllerListAdvisories200Response>(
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

  /// Record an inspected (partial/duplicate/excess aware) receipt
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyReceiptDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyAcquisitionControllerReceive201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyAcquisitionControllerReceive201Response>>
      assetJourneyAcquisitionControllerReceive({
    required String idempotencyKey,
    required AssetJourneyReceiptDto assetJourneyReceiptDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/receipts';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyReceiptDto);
      _bodyData =
          _serializers.serialize(assetJourneyReceiptDto, specifiedType: _type);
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

    AssetJourneyAcquisitionControllerReceive201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyAcquisitionControllerReceive201Response),
            ) as AssetJourneyAcquisitionControllerReceive201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyAcquisitionControllerReceive201Response>(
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

  /// Low-stock and 30-day expiry alerts (advisory, no ordering effect)
  ///
  ///
  /// Parameters:
  /// * [organizationId] - School-leaf organization id
  /// * [limit]
  /// * [cursor] - Opaque integrity-bound cursor: the next_cursor of the previous page of the same endpoint, filters and scope
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyAlertsControllerList200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyAlertsControllerList200Response>>
      assetJourneyAlertsControllerList({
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
    final _path = r'/api/v1/assets/stores/alerts';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
    };

    final _response = await _dio.request<Object>(
      _path,
      options: _options,
      queryParameters: _queryParameters,
      cancelToken: cancelToken,
      onSendProgress: onSendProgress,
      onReceiveProgress: onReceiveProgress,
    );

    AssetJourneyAlertsControllerList200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType:
                  const FullType(AssetJourneyAlertsControllerList200Response),
            ) as AssetJourneyAlertsControllerList200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyAlertsControllerList200Response>(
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

  /// Recipient acknowledgement of a handover
  ///
  ///
  /// Parameters:
  /// * [id] - Handover id
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyAcknowledgementDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyCustodyControllerAcknowledge201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyCustodyControllerAcknowledge201Response>>
      assetJourneyCustodyControllerAcknowledge({
    required String id,
    required String idempotencyKey,
    required AssetJourneyAcknowledgementDto assetJourneyAcknowledgementDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/handovers/{id}/acknowledgement'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyAcknowledgementDto);
      _bodyData = _serializers.serialize(assetJourneyAcknowledgementDto,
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

    AssetJourneyCustodyControllerAcknowledge201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyCustodyControllerAcknowledge201Response),
            ) as AssetJourneyCustodyControllerAcknowledge201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyCustodyControllerAcknowledge201Response>(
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

  /// Create (or replay) a handover for a reservation
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyHandoverDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyCustodyControllerHandover201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyCustodyControllerHandover201Response>>
      assetJourneyCustodyControllerHandover({
    required String idempotencyKey,
    required AssetJourneyHandoverDto assetJourneyHandoverDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/handovers';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyHandoverDto);
      _bodyData =
          _serializers.serialize(assetJourneyHandoverDto, specifiedType: _type);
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

    AssetJourneyCustodyControllerHandover201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyCustodyControllerHandover201Response),
            ) as AssetJourneyCustodyControllerHandover201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyCustodyControllerHandover201Response>(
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

  /// Reserve an asset at a base custody version
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyReservationDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyCustodyControllerReserve201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyCustodyControllerReserve201Response>>
      assetJourneyCustodyControllerReserve({
    required String id,
    required String idempotencyKey,
    required AssetJourneyReservationDto assetJourneyReservationDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/{id}/reservations'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyReservationDto);
      _bodyData = _serializers.serialize(assetJourneyReservationDto,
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

    AssetJourneyCustodyControllerReserve201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyCustodyControllerReserve201Response),
            ) as AssetJourneyCustodyControllerReserve201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyCustodyControllerReserve201Response>(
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

  /// Revoke, report lost, return or reassign an asset
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyTransitionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyCustodyControllerTransition201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyCustodyControllerTransition201Response>>
      assetJourneyCustodyControllerTransition({
    required String id,
    required String idempotencyKey,
    required AssetJourneyTransitionDto assetJourneyTransitionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/{id}/assignment-transitions'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyTransitionDto);
      _bodyData = _serializers.serialize(assetJourneyTransitionDto,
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

    AssetJourneyCustodyControllerTransition201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyCustodyControllerTransition201Response),
            ) as AssetJourneyCustodyControllerTransition201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyCustodyControllerTransition201Response>(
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

  /// Separation-of-duties approval or refusal
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyDisposalApprovalDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyDisposalControllerApprove201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyDisposalControllerApprove201Response>>
      assetJourneyDisposalControllerApprove({
    required String id,
    required String idempotencyKey,
    required AssetJourneyDisposalApprovalDto assetJourneyDisposalApprovalDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/disposals/{id}/approval'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyDisposalApprovalDto);
      _bodyData = _serializers.serialize(assetJourneyDisposalApprovalDto,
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

    AssetJourneyDisposalControllerApprove201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyDisposalControllerApprove201Response),
            ) as AssetJourneyDisposalControllerApprove201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyDisposalControllerApprove201Response>(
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

  /// Record evidence and accounting reference; asset becomes disposed
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyDisposalEvidenceDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyDisposalControllerComplete201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyDisposalControllerComplete201Response>>
      assetJourneyDisposalControllerComplete({
    required String id,
    required String idempotencyKey,
    required AssetJourneyDisposalEvidenceDto assetJourneyDisposalEvidenceDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/disposals/{id}/evidence'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyDisposalEvidenceDto);
      _bodyData = _serializers.serialize(assetJourneyDisposalEvidenceDto,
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

    AssetJourneyDisposalControllerComplete201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyDisposalControllerComplete201Response),
            ) as AssetJourneyDisposalControllerComplete201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyDisposalControllerComplete201Response>(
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

  /// Append a forward correction of classification or value
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyDisposalCorrectionDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyDisposalControllerReverse201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyDisposalControllerReverse201Response>>
      assetJourneyDisposalControllerCorrect({
    required String id,
    required String idempotencyKey,
    required AssetJourneyDisposalCorrectionDto
        assetJourneyDisposalCorrectionDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/disposals/{id}/corrections'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyDisposalCorrectionDto);
      _bodyData = _serializers.serialize(assetJourneyDisposalCorrectionDto,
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

    AssetJourneyDisposalControllerReverse201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyDisposalControllerReverse201Response),
            ) as AssetJourneyDisposalControllerReverse201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyDisposalControllerReverse201Response>(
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

  /// Request a reviewed disposal
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyDisposalRequestDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyDisposalControllerRequest201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyDisposalControllerRequest201Response>>
      assetJourneyDisposalControllerRequest({
    required String idempotencyKey,
    required AssetJourneyDisposalRequestDto assetJourneyDisposalRequestDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/disposals';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyDisposalRequestDto);
      _bodyData = _serializers.serialize(assetJourneyDisposalRequestDto,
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

    AssetJourneyDisposalControllerRequest201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyDisposalControllerRequest201Response),
            ) as AssetJourneyDisposalControllerRequest201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyDisposalControllerRequest201Response>(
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

  /// Reverse a disposal while custody is recoverable
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyDisposalReversalDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyDisposalControllerReverse201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyDisposalControllerReverse201Response>>
      assetJourneyDisposalControllerReverse({
    required String id,
    required String idempotencyKey,
    required AssetJourneyDisposalReversalDto assetJourneyDisposalReversalDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/disposals/{id}/reversal'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyDisposalReversalDto);
      _bodyData = _serializers.serialize(assetJourneyDisposalReversalDto,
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

    AssetJourneyDisposalControllerReverse201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyDisposalControllerReverse201Response),
            ) as AssetJourneyDisposalControllerReverse201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyDisposalControllerReverse201Response>(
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

  /// Independent acceptance; returns the asset to service
  ///
  ///
  /// Parameters:
  /// * [id]
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyAcceptanceDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyMaintenanceControllerAccept201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyMaintenanceControllerAccept201Response>>
      assetJourneyMaintenanceControllerAccept({
    required String id,
    required String idempotencyKey,
    required AssetJourneyAcceptanceDto assetJourneyAcceptanceDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/maintenance/work-orders/{id}/acceptance'.replaceAll(
        '{' r'id' '}',
        encodeQueryParameter(_serializers, id, const FullType(String))
            .toString());
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyAcceptanceDto);
      _bodyData = _serializers.serialize(assetJourneyAcceptanceDto,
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

    AssetJourneyMaintenanceControllerAccept201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyMaintenanceControllerAccept201Response),
            ) as AssetJourneyMaintenanceControllerAccept201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyMaintenanceControllerAccept201Response>(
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

  /// Issue a work order with parts, cost and evidence
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyWorkOrderDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyMaintenanceControllerIssue201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyMaintenanceControllerIssue201Response>>
      assetJourneyMaintenanceControllerIssue({
    required String idempotencyKey,
    required AssetJourneyWorkOrderDto assetJourneyWorkOrderDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/maintenance/work-orders';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyWorkOrderDto);
      _bodyData = _serializers.serialize(assetJourneyWorkOrderDto,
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

    AssetJourneyMaintenanceControllerIssue201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyMaintenanceControllerIssue201Response),
            ) as AssetJourneyMaintenanceControllerIssue201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyMaintenanceControllerIssue201Response>(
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

  /// Report a fault; the asset goes out of service
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyFaultDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyMaintenanceControllerReportFault201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyMaintenanceControllerReportFault201Response>>
      assetJourneyMaintenanceControllerReportFault({
    required String idempotencyKey,
    required AssetJourneyFaultDto assetJourneyFaultDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/maintenance/faults';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyFaultDto);
      _bodyData =
          _serializers.serialize(assetJourneyFaultDto, specifiedType: _type);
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

    AssetJourneyMaintenanceControllerReportFault201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyMaintenanceControllerReportFault201Response),
            ) as AssetJourneyMaintenanceControllerReportFault201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyMaintenanceControllerReportFault201Response>(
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

  /// As-of custody/location/holder-reference cohort (minimum necessary)
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [asOf] - As-of instant (default now)
  /// * [currency]
  /// * [categoryId]
  /// * [fields] - Extra columns (closed allowlist, comma-separated or repeated). Identity columns need asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerCustody200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerCustody200Response>>
      assetJourneyReportsControllerCustody({
    required String organizationId,
    num? limit = 25,
    String? cursor,
    DateTime? asOf,
    String? currency,
    String? categoryId,
    BuiltList<String>? fields,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/reports/custody';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
      if (asOf != null)
        r'asOf':
            encodeQueryParameter(_serializers, asOf, const FullType(DateTime)),
      if (currency != null)
        r'currency': encodeQueryParameter(
            _serializers, currency, const FullType(String)),
      if (categoryId != null)
        r'categoryId': encodeQueryParameter(
            _serializers, categoryId, const FullType(String)),
      if (fields != null)
        r'fields': encodeCollectionQueryParameter<String>(
          _serializers,
          fields,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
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

    AssetJourneyReportsControllerCustody200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyReportsControllerCustody200Response),
            ) as AssetJourneyReportsControllerCustody200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerCustody200Response>(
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

  /// Assets out of service (maintenance cohort)
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [asOf] - As-of instant (default now)
  /// * [currency]
  /// * [categoryId]
  /// * [fields] - Extra columns (closed allowlist, comma-separated or repeated). Identity columns need asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerMaintenance200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerMaintenance200Response>>
      assetJourneyReportsControllerMaintenance({
    required String organizationId,
    num? limit = 25,
    String? cursor,
    DateTime? asOf,
    String? currency,
    String? categoryId,
    BuiltList<String>? fields,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/reports/maintenance';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
      if (asOf != null)
        r'asOf':
            encodeQueryParameter(_serializers, asOf, const FullType(DateTime)),
      if (currency != null)
        r'currency': encodeQueryParameter(
            _serializers, currency, const FullType(String)),
      if (categoryId != null)
        r'categoryId': encodeQueryParameter(
            _serializers, categoryId, const FullType(String)),
      if (fields != null)
        r'fields': encodeCollectionQueryParameter<String>(
          _serializers,
          fields,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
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

    AssetJourneyReportsControllerMaintenance200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyReportsControllerMaintenance200Response),
            ) as AssetJourneyReportsControllerMaintenance200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerMaintenance200Response>(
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

  /// Missing-asset investigation cohort
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [asOf] - As-of instant (default now)
  /// * [currency]
  /// * [categoryId]
  /// * [fields] - Extra columns (closed allowlist, comma-separated or repeated). Identity columns need asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerMissing200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerMissing200Response>>
      assetJourneyReportsControllerMissing({
    required String organizationId,
    num? limit = 25,
    String? cursor,
    DateTime? asOf,
    String? currency,
    String? categoryId,
    BuiltList<String>? fields,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/reports/missing';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
      if (asOf != null)
        r'asOf':
            encodeQueryParameter(_serializers, asOf, const FullType(DateTime)),
      if (currency != null)
        r'currency': encodeQueryParameter(
            _serializers, currency, const FullType(String)),
      if (categoryId != null)
        r'categoryId': encodeQueryParameter(
            _serializers, categoryId, const FullType(String)),
      if (fields != null)
        r'fields': encodeCollectionQueryParameter<String>(
          _serializers,
          fields,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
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

    AssetJourneyReportsControllerMissing200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyReportsControllerMissing200Response),
            ) as AssetJourneyReportsControllerMissing200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerMissing200Response>(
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

  /// As-of asset register with completeness
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [asOf] - As-of instant (default now)
  /// * [currency]
  /// * [categoryId]
  /// * [fields] - Extra columns (closed allowlist, comma-separated or repeated). Identity columns need asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerRegister200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerRegister200Response>>
      assetJourneyReportsControllerRegister({
    required String organizationId,
    num? limit = 25,
    String? cursor,
    DateTime? asOf,
    String? currency,
    String? categoryId,
    BuiltList<String>? fields,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/reports/register';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
      if (asOf != null)
        r'asOf':
            encodeQueryParameter(_serializers, asOf, const FullType(DateTime)),
      if (currency != null)
        r'currency': encodeQueryParameter(
            _serializers, currency, const FullType(String)),
      if (categoryId != null)
        r'categoryId': encodeQueryParameter(
            _serializers, categoryId, const FullType(String)),
      if (fields != null)
        r'fields': encodeCollectionQueryParameter<String>(
          _serializers,
          fields,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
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

    AssetJourneyReportsControllerRegister200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyReportsControllerRegister200Response),
            ) as AssetJourneyReportsControllerRegister200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerRegister200Response>(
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

  /// Replay a batch of typed offline scan intents
  ///
  ///
  /// Parameters:
  /// * [idempotencyKey] - Durable idempotency key; the body intent_id is the stable intent
  /// * [assetJourneyScanBatchDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerScan201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerScan201Response>>
      assetJourneyReportsControllerScan({
    required String idempotencyKey,
    required AssetJourneyScanBatchDto assetJourneyScanBatchDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/scan-intents';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(AssetJourneyScanBatchDto);
      _bodyData = _serializers.serialize(assetJourneyScanBatchDto,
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

    AssetJourneyReportsControllerScan201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType:
                  const FullType(AssetJourneyReportsControllerScan201Response),
            ) as AssetJourneyReportsControllerScan201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerScan201Response>(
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

  /// As-of stock per item and lot: buckets, expiry, held reservations, open variances
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [asOf] - As-of instant (default now)
  /// * [currency]
  /// * [categoryId]
  /// * [fields] - Extra columns (closed allowlist, comma-separated or repeated). Identity columns need asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerStock200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerStock200Response>>
      assetJourneyReportsControllerStock({
    required String organizationId,
    num? limit = 25,
    String? cursor,
    DateTime? asOf,
    String? currency,
    String? categoryId,
    BuiltList<String>? fields,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/reports/stock';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
      if (asOf != null)
        r'asOf':
            encodeQueryParameter(_serializers, asOf, const FullType(DateTime)),
      if (currency != null)
        r'currency': encodeQueryParameter(
            _serializers, currency, const FullType(String)),
      if (categoryId != null)
        r'categoryId': encodeQueryParameter(
            _serializers, categoryId, const FullType(String)),
      if (fields != null)
        r'fields': encodeCollectionQueryParameter<String>(
          _serializers,
          fields,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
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

    AssetJourneyReportsControllerStock200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType:
                  const FullType(AssetJourneyReportsControllerStock200Response),
            ) as AssetJourneyReportsControllerStock200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerStock200Response>(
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

  /// Per-currency valuation; policy-missing rows explicit
  ///
  ///
  /// Parameters:
  /// * [organizationId]
  /// * [limit]
  /// * [cursor] - Keyset cursor
  /// * [asOf] - As-of instant (default now)
  /// * [currency]
  /// * [categoryId]
  /// * [fields] - Extra columns (closed allowlist, comma-separated or repeated). Identity columns need asset.report.identity.view; without it the request is denied (403 ASSET.REPORT.IDENTITY_FIELD_DENIED).
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [AssetJourneyReportsControllerValuation200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<AssetJourneyReportsControllerValuation200Response>>
      assetJourneyReportsControllerValuation({
    required String organizationId,
    num? limit = 25,
    String? cursor,
    DateTime? asOf,
    String? currency,
    String? categoryId,
    BuiltList<String>? fields,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/assets/reports/valuation';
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
      r'organizationId': encodeQueryParameter(
          _serializers, organizationId, const FullType(String)),
      if (limit != null)
        r'limit':
            encodeQueryParameter(_serializers, limit, const FullType(num)),
      if (cursor != null)
        r'cursor':
            encodeQueryParameter(_serializers, cursor, const FullType(String)),
      if (asOf != null)
        r'asOf':
            encodeQueryParameter(_serializers, asOf, const FullType(DateTime)),
      if (currency != null)
        r'currency': encodeQueryParameter(
            _serializers, currency, const FullType(String)),
      if (categoryId != null)
        r'categoryId': encodeQueryParameter(
            _serializers, categoryId, const FullType(String)),
      if (fields != null)
        r'fields': encodeCollectionQueryParameter<String>(
          _serializers,
          fields,
          const FullType(BuiltList, [FullType(String)]),
          format: ListFormat.multi,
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

    AssetJourneyReportsControllerValuation200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
              rawResponse,
              specifiedType: const FullType(
                  AssetJourneyReportsControllerValuation200Response),
            ) as AssetJourneyReportsControllerValuation200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<AssetJourneyReportsControllerValuation200Response>(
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
