//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_unapproved_element_dto.g.dart';

/// WorkflowUnapprovedElementDto
///
/// Properties:
/// * [kind]
/// * [name]
@BuiltValue()
abstract class WorkflowUnapprovedElementDto
    implements
        Built<
          WorkflowUnapprovedElementDto,
          WorkflowUnapprovedElementDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  WorkflowUnapprovedElementDtoKindEnum get kind;
  // enum kindEnum {  actor,  threshold,  provider,  sanction,  schedule,  };

  @BuiltValueField(wireName: r'name')
  String get name;

  WorkflowUnapprovedElementDto._();

  factory WorkflowUnapprovedElementDto([
    void updates(WorkflowUnapprovedElementDtoBuilder b),
  ]) = _$WorkflowUnapprovedElementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowUnapprovedElementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowUnapprovedElementDto> get serializer =>
      _$WorkflowUnapprovedElementDtoSerializer();
}

class _$WorkflowUnapprovedElementDtoSerializer
    implements PrimitiveSerializer<WorkflowUnapprovedElementDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowUnapprovedElementDto,
    _$WorkflowUnapprovedElementDto,
  ];

  @override
  final String wireName = r'WorkflowUnapprovedElementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowUnapprovedElementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(WorkflowUnapprovedElementDtoKindEnum),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowUnapprovedElementDto object, {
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
    required WorkflowUnapprovedElementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkflowUnapprovedElementDtoKindEnum,
                    ),
                  )
                  as WorkflowUnapprovedElementDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowUnapprovedElementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowUnapprovedElementDtoBuilder();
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

class WorkflowUnapprovedElementDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'actor')
  static const WorkflowUnapprovedElementDtoKindEnum actor =
      _$workflowUnapprovedElementDtoKindEnum_actor;
  @BuiltValueEnumConst(wireName: r'threshold')
  static const WorkflowUnapprovedElementDtoKindEnum threshold =
      _$workflowUnapprovedElementDtoKindEnum_threshold;
  @BuiltValueEnumConst(wireName: r'provider')
  static const WorkflowUnapprovedElementDtoKindEnum provider =
      _$workflowUnapprovedElementDtoKindEnum_provider;
  @BuiltValueEnumConst(wireName: r'sanction')
  static const WorkflowUnapprovedElementDtoKindEnum sanction =
      _$workflowUnapprovedElementDtoKindEnum_sanction;
  @BuiltValueEnumConst(wireName: r'schedule')
  static const WorkflowUnapprovedElementDtoKindEnum schedule =
      _$workflowUnapprovedElementDtoKindEnum_schedule;

  static Serializer<WorkflowUnapprovedElementDtoKindEnum> get serializer =>
      _$workflowUnapprovedElementDtoKindEnumSerializer;

  const WorkflowUnapprovedElementDtoKindEnum._(String name) : super(name);

  static BuiltSet<WorkflowUnapprovedElementDtoKindEnum> get values =>
      _$workflowUnapprovedElementDtoKindEnumValues;
  static WorkflowUnapprovedElementDtoKindEnum valueOf(String name) =>
      _$workflowUnapprovedElementDtoKindEnumValueOf(name);
}
