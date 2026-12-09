//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'dart:async';

import 'package:built_value/json_object.dart';
import 'package:built_value/serializer.dart';
import 'package:dio/dio.dart';

import 'package:brightpath_api/src/api_util.dart';
import 'package:brightpath_api/src/model/clinical_controller_create201_response.dart';
import 'package:brightpath_api/src/model/clinical_controller_list_encounters200_response.dart';
import 'package:brightpath_api/src/model/clinical_controller_list_medication_orders200_response.dart';
import 'package:brightpath_api/src/model/clinical_create_encounter_dto.dart';
import 'package:brightpath_api/src/model/clinical_detail_controller_read_encounter200_response.dart';
import 'package:brightpath_api/src/model/clinical_detail_controller_read_medication_order200_response.dart';

class ClinicalApi {
  final Dio _dio;

  final Serializers _serializers;

  const ClinicalApi(this._dio, this._serializers);

  /// Record a clinical encounter (EncounterDto v1)
  /// Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.
  ///
  /// Parameters:
  /// * [idempotencyKey] - Required. Bound with intent_id, actor/scope and the effect digest (FR-011). The legacy X-Idempotency-Key is also accepted.
  /// * [clinicalCreateEncounterDto]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ClinicalControllerCreate201Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ClinicalControllerCreate201Response>>
  clinicalControllerCreate({
    required String idempotencyKey,
    required ClinicalCreateEncounterDto clinicalCreateEncounterDto,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/clinical/encounters';
    final _options = Options(
      method: r'POST',
      headers: <String, dynamic>{
        r'Idempotency-Key': idempotencyKey,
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
      const _type = FullType(ClinicalCreateEncounterDto);
      _bodyData = _serializers.serialize(
        clinicalCreateEncounterDto,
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

    ClinicalControllerCreate201Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ClinicalControllerCreate201Response,
                  ),
                )
                as ClinicalControllerCreate201Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ClinicalControllerCreate201Response>(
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

  /// List one learner encounters (keyset; projection by capability)
  /// Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.
  ///
  /// Parameters:
  /// * [learnerId] - The exact learner. Every clinical read predicates tenant, the learner school leaf and the learner (FR-010).
  /// * [purpose] - Purpose code configured by the school clinical authority policy. Absent or not granted: 403.
  /// * [cursor] - Opaque next_cursor from the previous page
  /// * [limit]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ClinicalControllerListEncounters200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ClinicalControllerListEncounters200Response>>
  clinicalControllerListEncounters({
    required String learnerId,
    String? purpose,
    String? cursor,
    num? limit = 25,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/clinical/encounters';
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
      r'learner_id': encodeQueryParameter(
        _serializers,
        learnerId,
        const FullType(String),
      ),
      if (purpose != null)
        r'purpose': encodeQueryParameter(
          _serializers,
          purpose,
          const FullType(String),
        ),
      if (cursor != null)
        r'cursor': encodeQueryParameter(
          _serializers,
          cursor,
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

    ClinicalControllerListEncounters200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ClinicalControllerListEncounters200Response,
                  ),
                )
                as ClinicalControllerListEncounters200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ClinicalControllerListEncounters200Response>(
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

  /// List one learner medication order versions (keyset; projection by capability)
  /// Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.
  ///
  /// Parameters:
  /// * [learnerId] - The exact learner. Every clinical read predicates tenant, the learner school leaf and the learner (FR-010).
  /// * [purpose] - Purpose code configured by the school clinical authority policy. Absent or not granted: 403.
  /// * [cursor] - Opaque next_cursor from the previous page
  /// * [limit]
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ClinicalControllerListMedicationOrders200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ClinicalControllerListMedicationOrders200Response>>
  clinicalControllerListMedicationOrders({
    required String learnerId,
    String? purpose,
    String? cursor,
    num? limit = 25,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/clinical/medication-orders';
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
      r'learner_id': encodeQueryParameter(
        _serializers,
        learnerId,
        const FullType(String),
      ),
      if (purpose != null)
        r'purpose': encodeQueryParameter(
          _serializers,
          purpose,
          const FullType(String),
        ),
      if (cursor != null)
        r'cursor': encodeQueryParameter(
          _serializers,
          cursor,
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

    ClinicalControllerListMedicationOrders200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ClinicalControllerListMedicationOrders200Response,
                  ),
                )
                as ClinicalControllerListMedicationOrders200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ClinicalControllerListMedicationOrders200Response>(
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

  /// Read one encounter with its attributable version history (projection by capability)
  /// Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.
  ///
  /// Parameters:
  /// * [id] - Encounter id
  /// * [purpose] - Purpose code configured by the school clinical authority policy. Absent or not granted: 403.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ClinicalDetailControllerReadEncounter200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ClinicalDetailControllerReadEncounter200Response>>
  clinicalDetailControllerReadEncounter({
    required String id,
    String? purpose,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/clinical/encounters/{id}'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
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
      if (purpose != null)
        r'purpose': encodeQueryParameter(
          _serializers,
          purpose,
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

    ClinicalDetailControllerReadEncounter200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ClinicalDetailControllerReadEncounter200Response,
                  ),
                )
                as ClinicalDetailControllerReadEncounter200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ClinicalDetailControllerReadEncounter200Response>(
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

  /// Read one medication order version and the current order_version (projection by capability)
  /// Not admitted by the release profile (FR-009): answers the registered disabled-operation response before any domain read.
  ///
  /// Parameters:
  /// * [id] - Medication order version id
  /// * [purpose] - Purpose code configured by the school clinical authority policy. Absent or not granted: 403.
  /// * [cancelToken] - A [CancelToken] that can be used to cancel the operation
  /// * [headers] - Can be used to add additional headers to the request
  /// * [extras] - Can be used to add flags to the request
  /// * [validateStatus] - A [ValidateStatus] callback that can be used to determine request success based on the HTTP status of the response
  /// * [onSendProgress] - A [ProgressCallback] that can be used to get the send progress
  /// * [onReceiveProgress] - A [ProgressCallback] that can be used to get the receive progress
  ///
  /// Returns a [Future] containing a [Response] with a [ClinicalDetailControllerReadMedicationOrder200Response] as data
  /// Throws [DioException] if API call or serialization fails
  Future<Response<ClinicalDetailControllerReadMedicationOrder200Response>>
  clinicalDetailControllerReadMedicationOrder({
    required String id,
    String? purpose,
    CancelToken? cancelToken,
    Map<String, dynamic>? headers,
    Map<String, dynamic>? extra,
    ValidateStatus? validateStatus,
    ProgressCallback? onSendProgress,
    ProgressCallback? onReceiveProgress,
  }) async {
    final _path = r'/api/v1/clinical/medication-orders/{id}'.replaceAll(
      '{'
      r'id'
      '}',
      encodeQueryParameter(_serializers, id, const FullType(String)).toString(),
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
      if (purpose != null)
        r'purpose': encodeQueryParameter(
          _serializers,
          purpose,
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

    ClinicalDetailControllerReadMedicationOrder200Response? _responseData;

    try {
      final rawResponse = _response.data;
      _responseData = rawResponse == null
          ? null
          : _serializers.deserialize(
                  rawResponse,
                  specifiedType: const FullType(
                    ClinicalDetailControllerReadMedicationOrder200Response,
                  ),
                )
                as ClinicalDetailControllerReadMedicationOrder200Response;
    } catch (error, stackTrace) {
      throw DioException(
        requestOptions: _response.requestOptions,
        response: _response,
        type: DioExceptionType.unknown,
        error: error,
        stackTrace: stackTrace,
      );
    }

    return Response<ClinicalDetailControllerReadMedicationOrder200Response>(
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
