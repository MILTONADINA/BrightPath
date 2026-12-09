//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_error_log_dto.g.dart';

/// CreateErrorLogDto
///
/// Properties:
/// * [errorType] - Error category/type
/// * [severity]
/// * [message] - Human-readable error message
/// * [stackTrace] - Stack trace
/// * [context] - Arbitrary context
@BuiltValue()
abstract class CreateErrorLogDto
    implements Built<CreateErrorLogDto, CreateErrorLogDtoBuilder> {
  /// Error category/type
  @BuiltValueField(wireName: r'error_type')
  String get errorType;

  @BuiltValueField(wireName: r'severity')
  CreateErrorLogDtoSeverityEnum get severity;
  // enum severityEnum {  low,  medium,  high,  critical,  };

  /// Human-readable error message
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Stack trace
  @BuiltValueField(wireName: r'stack_trace')
  String? get stackTrace;

  /// Arbitrary context
  @BuiltValueField(wireName: r'context')
  JsonObject? get context;

  CreateErrorLogDto._();

  factory CreateErrorLogDto([void updates(CreateErrorLogDtoBuilder b)]) =
      _$CreateErrorLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateErrorLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateErrorLogDto> get serializer =>
      _$CreateErrorLogDtoSerializer();
}

class _$CreateErrorLogDtoSerializer
    implements PrimitiveSerializer<CreateErrorLogDto> {
  @override
  final Iterable<Type> types = const [CreateErrorLogDto, _$CreateErrorLogDto];

  @override
  final String wireName = r'CreateErrorLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateErrorLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'error_type';
    yield serializers.serialize(
      object.errorType,
      specifiedType: const FullType(String),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(CreateErrorLogDtoSeverityEnum),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.stackTrace != null) {
      yield r'stack_trace';
      yield serializers.serialize(
        object.stackTrace,
        specifiedType: const FullType(String),
      );
    }
    if (object.context != null) {
      yield r'context';
      yield serializers.serialize(
        object.context,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateErrorLogDto object, {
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
    required CreateErrorLogDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'error_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.errorType = valueDes;
          break;
        case r'severity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateErrorLogDtoSeverityEnum,
                    ),
                  )
                  as CreateErrorLogDtoSeverityEnum;
          result.severity = valueDes;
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
        case r'stack_trace':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stackTrace = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateErrorLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateErrorLogDtoBuilder();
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

class CreateErrorLogDtoSeverityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateErrorLogDtoSeverityEnum low =
      _$createErrorLogDtoSeverityEnum_low;
  @BuiltValueEnumConst(wireName: r'medium')
  static const CreateErrorLogDtoSeverityEnum medium =
      _$createErrorLogDtoSeverityEnum_medium;
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateErrorLogDtoSeverityEnum high =
      _$createErrorLogDtoSeverityEnum_high;
  @BuiltValueEnumConst(wireName: r'critical')
  static const CreateErrorLogDtoSeverityEnum critical =
      _$createErrorLogDtoSeverityEnum_critical;

  static Serializer<CreateErrorLogDtoSeverityEnum> get serializer =>
      _$createErrorLogDtoSeverityEnumSerializer;

  const CreateErrorLogDtoSeverityEnum._(String name) : super(name);

  static BuiltSet<CreateErrorLogDtoSeverityEnum> get values =>
      _$createErrorLogDtoSeverityEnumValues;
  static CreateErrorLogDtoSeverityEnum valueOf(String name) =>
      _$createErrorLogDtoSeverityEnumValueOf(name);
}
