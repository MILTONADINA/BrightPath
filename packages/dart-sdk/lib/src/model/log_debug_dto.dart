//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_debug_dto.g.dart';

/// LogDebugDto
///
/// Properties:
/// * [message] - Debug message
/// * [level] - Log level
/// * [context] - Additional context
@BuiltValue()
abstract class LogDebugDto implements Built<LogDebugDto, LogDebugDtoBuilder> {
  /// Debug message
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Log level
  @BuiltValueField(wireName: r'level')
  LogDebugDtoLevelEnum? get level;
  // enum levelEnum {  debug,  info,  warn,  };

  /// Additional context
  @BuiltValueField(wireName: r'context')
  JsonObject? get context;

  LogDebugDto._();

  factory LogDebugDto([void updates(LogDebugDtoBuilder b)]) = _$LogDebugDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogDebugDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogDebugDto> get serializer => _$LogDebugDtoSerializer();
}

class _$LogDebugDtoSerializer implements PrimitiveSerializer<LogDebugDto> {
  @override
  final Iterable<Type> types = const [LogDebugDto, _$LogDebugDto];

  @override
  final String wireName = r'LogDebugDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogDebugDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.level != null) {
      yield r'level';
      yield serializers.serialize(
        object.level,
        specifiedType: const FullType(LogDebugDtoLevelEnum),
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
    LogDebugDto object, {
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
    required LogDebugDtoBuilder result,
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
        case r'level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LogDebugDtoLevelEnum),
                  )
                  as LogDebugDtoLevelEnum;
          result.level = valueDes;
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
  LogDebugDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogDebugDtoBuilder();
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

class LogDebugDtoLevelEnum extends EnumClass {
  /// Log level
  @BuiltValueEnumConst(wireName: r'debug')
  static const LogDebugDtoLevelEnum debug = _$logDebugDtoLevelEnum_debug;

  /// Log level
  @BuiltValueEnumConst(wireName: r'info')
  static const LogDebugDtoLevelEnum info = _$logDebugDtoLevelEnum_info;

  /// Log level
  @BuiltValueEnumConst(wireName: r'warn')
  static const LogDebugDtoLevelEnum warn = _$logDebugDtoLevelEnum_warn;

  static Serializer<LogDebugDtoLevelEnum> get serializer =>
      _$logDebugDtoLevelEnumSerializer;

  const LogDebugDtoLevelEnum._(String name) : super(name);

  static BuiltSet<LogDebugDtoLevelEnum> get values =>
      _$logDebugDtoLevelEnumValues;
  static LogDebugDtoLevelEnum valueOf(String name) =>
      _$logDebugDtoLevelEnumValueOf(name);
}
