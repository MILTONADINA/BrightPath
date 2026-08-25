//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_error_dto.g.dart';

/// LogErrorDto
///
/// Properties:
/// * [message] - Error message
/// * [errorType] - Error type / name (stored as error_code)
/// * [stackTrace] - Stack trace
/// * [stack] - Stack trace (legacy field name)
/// * [severity] - Severity (free-form; defaults to error)
/// * [metadata] - Structured metadata (severity, url, tags, …)
/// * [context] - Additional context (legacy field name)
/// * [tenantId] - Ignored — tenant is derived from the JWT.
/// * [userId] - Ignored — user is derived from the JWT.
@BuiltValue()
abstract class LogErrorDto implements Built<LogErrorDto, LogErrorDtoBuilder> {
  /// Error message
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Error type / name (stored as error_code)
  @BuiltValueField(wireName: r'error_type')
  String? get errorType;

  /// Stack trace
  @BuiltValueField(wireName: r'stack_trace')
  String? get stackTrace;

  /// Stack trace (legacy field name)
  @BuiltValueField(wireName: r'stack')
  String? get stack;

  /// Severity (free-form; defaults to error)
  @BuiltValueField(wireName: r'severity')
  String? get severity;

  /// Structured metadata (severity, url, tags, …)
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  /// Additional context (legacy field name)
  @BuiltValueField(wireName: r'context')
  JsonObject? get context;

  /// Ignored — tenant is derived from the JWT.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Ignored — user is derived from the JWT.
  @BuiltValueField(wireName: r'user_id')
  String? get userId;

  LogErrorDto._();

  factory LogErrorDto([void updates(LogErrorDtoBuilder b)]) = _$LogErrorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogErrorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogErrorDto> get serializer => _$LogErrorDtoSerializer();
}

class _$LogErrorDtoSerializer implements PrimitiveSerializer<LogErrorDto> {
  @override
  final Iterable<Type> types = const [LogErrorDto, _$LogErrorDto];

  @override
  final String wireName = r'LogErrorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogErrorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.errorType != null) {
      yield r'error_type';
      yield serializers.serialize(
        object.errorType,
        specifiedType: const FullType(String),
      );
    }
    if (object.stackTrace != null) {
      yield r'stack_trace';
      yield serializers.serialize(
        object.stackTrace,
        specifiedType: const FullType(String),
      );
    }
    if (object.stack != null) {
      yield r'stack';
      yield serializers.serialize(
        object.stack,
        specifiedType: const FullType(String),
      );
    }
    if (object.severity != null) {
      yield r'severity';
      yield serializers.serialize(
        object.severity,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.context != null) {
      yield r'context';
      yield serializers.serialize(
        object.context,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.userId != null) {
      yield r'user_id';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LogErrorDto object, {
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
    required LogErrorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'error_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.errorType = valueDes;
          break;
        case r'stack_trace':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stackTrace = valueDes;
          break;
        case r'stack':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stack = valueDes;
          break;
        case r'severity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.severity = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        case r'context':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.context = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.userId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LogErrorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogErrorDtoBuilder();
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
