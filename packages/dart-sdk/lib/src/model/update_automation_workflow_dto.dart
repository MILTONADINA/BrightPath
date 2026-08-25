//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_automation_workflow_dto.g.dart';

/// UpdateAutomationWorkflowDto
///
/// Properties:
/// * [name]
/// * [description]
/// * [triggerType]
/// * [triggerConfig]
/// * [actions]
/// * [isEnabled]
@BuiltValue()
abstract class UpdateAutomationWorkflowDto
    implements
        Built<UpdateAutomationWorkflowDto, UpdateAutomationWorkflowDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'trigger_type')
  UpdateAutomationWorkflowDtoTriggerTypeEnum? get triggerType;
  // enum triggerTypeEnum {  event,  schedule,  manual,  };

  @BuiltValueField(wireName: r'trigger_config')
  JsonObject? get triggerConfig;

  @BuiltValueField(wireName: r'actions')
  BuiltList<String>? get actions;

  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  UpdateAutomationWorkflowDto._();

  factory UpdateAutomationWorkflowDto([
    void updates(UpdateAutomationWorkflowDtoBuilder b),
  ]) = _$UpdateAutomationWorkflowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAutomationWorkflowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAutomationWorkflowDto> get serializer =>
      _$UpdateAutomationWorkflowDtoSerializer();
}

class _$UpdateAutomationWorkflowDtoSerializer
    implements PrimitiveSerializer<UpdateAutomationWorkflowDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAutomationWorkflowDto,
    _$UpdateAutomationWorkflowDto,
  ];

  @override
  final String wireName = r'UpdateAutomationWorkflowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAutomationWorkflowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.triggerType != null) {
      yield r'trigger_type';
      yield serializers.serialize(
        object.triggerType,
        specifiedType: const FullType(
          UpdateAutomationWorkflowDtoTriggerTypeEnum,
        ),
      );
    }
    if (object.triggerConfig != null) {
      yield r'trigger_config';
      yield serializers.serialize(
        object.triggerConfig,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.actions != null) {
      yield r'actions';
      yield serializers.serialize(
        object.actions,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAutomationWorkflowDto object, {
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
    required UpdateAutomationWorkflowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'trigger_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateAutomationWorkflowDtoTriggerTypeEnum,
                    ),
                  )
                  as UpdateAutomationWorkflowDtoTriggerTypeEnum;
          result.triggerType = valueDes;
          break;
        case r'trigger_config':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.triggerConfig = valueDes;
          break;
        case r'actions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.actions.replace(valueDes);
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAutomationWorkflowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAutomationWorkflowDtoBuilder();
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

class UpdateAutomationWorkflowDtoTriggerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'event')
  static const UpdateAutomationWorkflowDtoTriggerTypeEnum event =
      _$updateAutomationWorkflowDtoTriggerTypeEnum_event;
  @BuiltValueEnumConst(wireName: r'schedule')
  static const UpdateAutomationWorkflowDtoTriggerTypeEnum schedule =
      _$updateAutomationWorkflowDtoTriggerTypeEnum_schedule;
  @BuiltValueEnumConst(wireName: r'manual')
  static const UpdateAutomationWorkflowDtoTriggerTypeEnum manual =
      _$updateAutomationWorkflowDtoTriggerTypeEnum_manual;

  static Serializer<UpdateAutomationWorkflowDtoTriggerTypeEnum>
  get serializer => _$updateAutomationWorkflowDtoTriggerTypeEnumSerializer;

  const UpdateAutomationWorkflowDtoTriggerTypeEnum._(String name) : super(name);

  static BuiltSet<UpdateAutomationWorkflowDtoTriggerTypeEnum> get values =>
      _$updateAutomationWorkflowDtoTriggerTypeEnumValues;
  static UpdateAutomationWorkflowDtoTriggerTypeEnum valueOf(String name) =>
      _$updateAutomationWorkflowDtoTriggerTypeEnumValueOf(name);
}
