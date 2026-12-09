//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'version_check_error_detail_dto.g.dart';

/// VersionCheckErrorDetailDto
///
/// Properties:
/// * [code] - Machine-readable failure code: a VALIDATION.* code (400; for example VALIDATION.FIELD_INVALID or VALIDATION.FIELD.UNKNOWN), TOO_MANY_REQUESTS (429), INTERNAL_SERVER_ERROR (500) or SERVICE_UNAVAILABLE (503)
/// * [message] - Human-readable failure message; Validation failed for a 400
/// * [requestId] - Correlation id of the request (also the X-Request-Id response header); quote it when reporting a failure
/// * [details] - Present on a 400 only: per-field validation failures with safe field paths, constraint names and value-free messages, never the rejected values. Absent on 429, 500 and 503.
/// * [errors] - Legacy structured validation failures emitted by handlers that throw a BadRequestException with an errors array. Absent for DTO validation.
/// * [messageKey]
/// * [correlationId] - Support lookup id; equals X-Request-Id
/// * [envelopeVersion]
/// * [retryable]
/// * [retryability]
/// * [reconciliation]
/// * [clientTransition]
/// * [userKey]
/// * [nextAction]
@BuiltValue()
abstract class VersionCheckErrorDetailDto
    implements
        Built<VersionCheckErrorDetailDto, VersionCheckErrorDetailDtoBuilder> {
  /// Machine-readable failure code: a VALIDATION.* code (400; for example VALIDATION.FIELD_INVALID or VALIDATION.FIELD.UNKNOWN), TOO_MANY_REQUESTS (429), INTERNAL_SERVER_ERROR (500) or SERVICE_UNAVAILABLE (503)
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Human-readable failure message; Validation failed for a 400
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Correlation id of the request (also the X-Request-Id response header); quote it when reporting a failure
  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  /// Present on a 400 only: per-field validation failures with safe field paths, constraint names and value-free messages, never the rejected values. Absent on 429, 500 and 503.
  @BuiltValueField(wireName: r'details')
  JsonObject? get details;

  /// Legacy structured validation failures emitted by handlers that throw a BadRequestException with an errors array. Absent for DTO validation.
  @BuiltValueField(wireName: r'errors')
  JsonObject? get errors;

  @BuiltValueField(wireName: r'message_key')
  String get messageKey;

  /// Support lookup id; equals X-Request-Id
  @BuiltValueField(wireName: r'correlation_id')
  String get correlationId;

  @BuiltValueField(wireName: r'envelope_version')
  num get envelopeVersion;

  @BuiltValueField(wireName: r'retryable')
  bool get retryable;

  @BuiltValueField(wireName: r'retryability')
  String get retryability;

  @BuiltValueField(wireName: r'reconciliation')
  String get reconciliation;

  @BuiltValueField(wireName: r'client_transition')
  String get clientTransition;

  @BuiltValueField(wireName: r'user_key')
  String get userKey;

  @BuiltValueField(wireName: r'next_action')
  String get nextAction;

  VersionCheckErrorDetailDto._();

  factory VersionCheckErrorDetailDto([
    void updates(VersionCheckErrorDetailDtoBuilder b),
  ]) = _$VersionCheckErrorDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VersionCheckErrorDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VersionCheckErrorDetailDto> get serializer =>
      _$VersionCheckErrorDetailDtoSerializer();
}

class _$VersionCheckErrorDetailDtoSerializer
    implements PrimitiveSerializer<VersionCheckErrorDetailDto> {
  @override
  final Iterable<Type> types = const [
    VersionCheckErrorDetailDto,
    _$VersionCheckErrorDetailDto,
  ];

  @override
  final String wireName = r'VersionCheckErrorDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VersionCheckErrorDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    if (object.details != null) {
      yield r'details';
      yield serializers.serialize(
        object.details,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.errors != null) {
      yield r'errors';
      yield serializers.serialize(
        object.errors,
        specifiedType: const FullType(JsonObject),
      );
    }
    yield r'message_key';
    yield serializers.serialize(
      object.messageKey,
      specifiedType: const FullType(String),
    );
    yield r'correlation_id';
    yield serializers.serialize(
      object.correlationId,
      specifiedType: const FullType(String),
    );
    yield r'envelope_version';
    yield serializers.serialize(
      object.envelopeVersion,
      specifiedType: const FullType(num),
    );
    yield r'retryable';
    yield serializers.serialize(
      object.retryable,
      specifiedType: const FullType(bool),
    );
    yield r'retryability';
    yield serializers.serialize(
      object.retryability,
      specifiedType: const FullType(String),
    );
    yield r'reconciliation';
    yield serializers.serialize(
      object.reconciliation,
      specifiedType: const FullType(String),
    );
    yield r'client_transition';
    yield serializers.serialize(
      object.clientTransition,
      specifiedType: const FullType(String),
    );
    yield r'user_key';
    yield serializers.serialize(
      object.userKey,
      specifiedType: const FullType(String),
    );
    yield r'next_action';
    yield serializers.serialize(
      object.nextAction,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VersionCheckErrorDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required VersionCheckErrorDetailDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.details = valueDes;
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.errors = valueDes;
          break;
        case r'message_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageKey = valueDes;
          break;
        case r'correlation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correlationId = valueDes;
          break;
        case r'envelope_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.envelopeVersion = valueDes;
          break;
        case r'retryable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retryable = valueDes;
          break;
        case r'retryability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retryability = valueDes;
          break;
        case r'reconciliation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reconciliation = valueDes;
          break;
        case r'client_transition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientTransition = valueDes;
          break;
        case r'user_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userKey = valueDes;
          break;
        case r'next_action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextAction = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VersionCheckErrorDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VersionCheckErrorDetailDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
