//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'workflow_entry_admission_dto.g.dart';

/// WorkflowEntryAdmissionDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same evaluation
/// * [organizationId]
/// * [subjectTransitionId] - Subject only: names the published contract entry to evaluate; it selects nothing to execute and grants no authority
@BuiltValue()
abstract class WorkflowEntryAdmissionDto
    implements
        Built<WorkflowEntryAdmissionDto, WorkflowEntryAdmissionDtoBuilder> {
  /// Client intent; a replay returns the same evaluation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Subject only: names the published contract entry to evaluate; it selects nothing to execute and grants no authority
  @BuiltValueField(wireName: r'subject_transition_id')
  String get subjectTransitionId;

  WorkflowEntryAdmissionDto._();

  factory WorkflowEntryAdmissionDto([
    void updates(WorkflowEntryAdmissionDtoBuilder b),
  ]) = _$WorkflowEntryAdmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkflowEntryAdmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkflowEntryAdmissionDto> get serializer =>
      _$WorkflowEntryAdmissionDtoSerializer();
}

class _$WorkflowEntryAdmissionDtoSerializer
    implements PrimitiveSerializer<WorkflowEntryAdmissionDto> {
  @override
  final Iterable<Type> types = const [
    WorkflowEntryAdmissionDto,
    _$WorkflowEntryAdmissionDto,
  ];

  @override
  final String wireName = r'WorkflowEntryAdmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkflowEntryAdmissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'subject_transition_id';
    yield serializers.serialize(
      object.subjectTransitionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkflowEntryAdmissionDto object, {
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
    required WorkflowEntryAdmissionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'subject_transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectTransitionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkflowEntryAdmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkflowEntryAdmissionDtoBuilder();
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
