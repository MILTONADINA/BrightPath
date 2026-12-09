//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_automation_workflow_dto.g.dart';

/// CreateAutomationWorkflowDto
///
/// Properties:
/// * [name] - Human-readable workflow name
/// * [description] - Optional description
/// * [triggerType]
/// * [triggerConfig] - Trigger configuration object
/// * [actions] - Ordered list of workflow actions
/// * [isEnabled] - Whether the workflow starts enabled
@BuiltValue()
abstract class CreateAutomationWorkflowDto
    implements
        Built<CreateAutomationWorkflowDto, CreateAutomationWorkflowDtoBuilder> {
  /// Human-readable workflow name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Optional description
  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'trigger_type')
  CreateAutomationWorkflowDtoTriggerTypeEnum get triggerType;
  // enum triggerTypeEnum {  event,  schedule,  manual,  };

  /// Trigger configuration object
  @BuiltValueField(wireName: r'trigger_config')
  JsonObject? get triggerConfig;

  /// Ordered list of workflow actions
  @BuiltValueField(wireName: r'actions')
  BuiltList<String>? get actions;

  /// Whether the workflow starts enabled
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  CreateAutomationWorkflowDto._();

  factory CreateAutomationWorkflowDto([
    void updates(CreateAutomationWorkflowDtoBuilder b),
  ]) = _$CreateAutomationWorkflowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAutomationWorkflowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAutomationWorkflowDto> get serializer =>
      _$CreateAutomationWorkflowDtoSerializer();
}

class _$CreateAutomationWorkflowDtoSerializer
    implements PrimitiveSerializer<CreateAutomationWorkflowDto> {
  @override
  final Iterable<Type> types = const [
    CreateAutomationWorkflowDto,
    _$CreateAutomationWorkflowDto,
  ];

  @override
  final String wireName = r'CreateAutomationWorkflowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAutomationWorkflowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'trigger_type';
    yield serializers.serialize(
      object.triggerType,
      specifiedType: const FullType(CreateAutomationWorkflowDtoTriggerTypeEnum),
    );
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
    CreateAutomationWorkflowDto object, {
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
    required CreateAutomationWorkflowDtoBuilder result,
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
                      CreateAutomationWorkflowDtoTriggerTypeEnum,
                    ),
                  )
                  as CreateAutomationWorkflowDtoTriggerTypeEnum;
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
  CreateAutomationWorkflowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAutomationWorkflowDtoBuilder();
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

class CreateAutomationWorkflowDtoTriggerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'event')
  static const CreateAutomationWorkflowDtoTriggerTypeEnum event =
      _$createAutomationWorkflowDtoTriggerTypeEnum_event;
  @BuiltValueEnumConst(wireName: r'schedule')
  static const CreateAutomationWorkflowDtoTriggerTypeEnum schedule =
      _$createAutomationWorkflowDtoTriggerTypeEnum_schedule;
  @BuiltValueEnumConst(wireName: r'manual')
  static const CreateAutomationWorkflowDtoTriggerTypeEnum manual =
      _$createAutomationWorkflowDtoTriggerTypeEnum_manual;

  static Serializer<CreateAutomationWorkflowDtoTriggerTypeEnum>
  get serializer => _$createAutomationWorkflowDtoTriggerTypeEnumSerializer;

  const CreateAutomationWorkflowDtoTriggerTypeEnum._(String name) : super(name);

  static BuiltSet<CreateAutomationWorkflowDtoTriggerTypeEnum> get values =>
      _$createAutomationWorkflowDtoTriggerTypeEnumValues;
  static CreateAutomationWorkflowDtoTriggerTypeEnum valueOf(String name) =>
      _$createAutomationWorkflowDtoTriggerTypeEnumValueOf(name);
}
