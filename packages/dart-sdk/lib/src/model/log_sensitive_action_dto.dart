//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_sensitive_action_dto.g.dart';

/// LogSensitiveActionDto
///
/// Properties:
/// * [actionType] - Action type
/// * [entityType] - Entity type the action targeted
/// * [entityId] - Entity ID the action targeted
@BuiltValue()
abstract class LogSensitiveActionDto
    implements Built<LogSensitiveActionDto, LogSensitiveActionDtoBuilder> {
  /// Action type
  @BuiltValueField(wireName: r'action_type')
  LogSensitiveActionDtoActionTypeEnum get actionType;
  // enum actionTypeEnum {  view,  modify,  };

  /// Entity type the action targeted
  @BuiltValueField(wireName: r'entity_type')
  String get entityType;

  /// Entity ID the action targeted
  @BuiltValueField(wireName: r'entity_id')
  String? get entityId;

  LogSensitiveActionDto._();

  factory LogSensitiveActionDto([
    void updates(LogSensitiveActionDtoBuilder b),
  ]) = _$LogSensitiveActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogSensitiveActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogSensitiveActionDto> get serializer =>
      _$LogSensitiveActionDtoSerializer();
}

class _$LogSensitiveActionDtoSerializer
    implements PrimitiveSerializer<LogSensitiveActionDto> {
  @override
  final Iterable<Type> types = const [
    LogSensitiveActionDto,
    _$LogSensitiveActionDto,
  ];

  @override
  final String wireName = r'LogSensitiveActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogSensitiveActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action_type';
    yield serializers.serialize(
      object.actionType,
      specifiedType: const FullType(LogSensitiveActionDtoActionTypeEnum),
    );
    yield r'entity_type';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(String),
    );
    if (object.entityId != null) {
      yield r'entity_id';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LogSensitiveActionDto object, {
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
    required LogSensitiveActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LogSensitiveActionDtoActionTypeEnum,
                    ),
                  )
                  as LogSensitiveActionDtoActionTypeEnum;
          result.actionType = valueDes;
          break;
        case r'entity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.entityId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LogSensitiveActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogSensitiveActionDtoBuilder();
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

class LogSensitiveActionDtoActionTypeEnum extends EnumClass {
  /// Action type
  @BuiltValueEnumConst(wireName: r'view')
  static const LogSensitiveActionDtoActionTypeEnum view =
      _$logSensitiveActionDtoActionTypeEnum_view;

  /// Action type
  @BuiltValueEnumConst(wireName: r'modify')
  static const LogSensitiveActionDtoActionTypeEnum modify =
      _$logSensitiveActionDtoActionTypeEnum_modify;

  static Serializer<LogSensitiveActionDtoActionTypeEnum> get serializer =>
      _$logSensitiveActionDtoActionTypeEnumSerializer;

  const LogSensitiveActionDtoActionTypeEnum._(String name) : super(name);

  static BuiltSet<LogSensitiveActionDtoActionTypeEnum> get values =>
      _$logSensitiveActionDtoActionTypeEnumValues;
  static LogSensitiveActionDtoActionTypeEnum valueOf(String name) =>
      _$logSensitiveActionDtoActionTypeEnumValueOf(name);
}
