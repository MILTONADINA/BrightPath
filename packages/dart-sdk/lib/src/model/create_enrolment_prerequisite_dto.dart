//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_enrolment_prerequisite_dto.g.dart';

/// CreateEnrolmentPrerequisiteDto
///
/// Properties:
/// * [organizationId] - School (organization) the prerequisite is authorized for
/// * [learnerId] - Learner (student) id
/// * [prerequisiteKind] - Prerequisite kind; must be one of the kinds in the school published policy
/// * [intentId] - Client intent id. A retry with the same intent returns the same record with no second authorization.
@BuiltValue()
abstract class CreateEnrolmentPrerequisiteDto
    implements
        Built<
          CreateEnrolmentPrerequisiteDto,
          CreateEnrolmentPrerequisiteDtoBuilder
        > {
  /// School (organization) the prerequisite is authorized for
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Learner (student) id
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Prerequisite kind; must be one of the kinds in the school published policy
  @BuiltValueField(wireName: r'prerequisite_kind')
  String get prerequisiteKind;

  /// Client intent id. A retry with the same intent returns the same record with no second authorization.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateEnrolmentPrerequisiteDto._();

  factory CreateEnrolmentPrerequisiteDto([
    void updates(CreateEnrolmentPrerequisiteDtoBuilder b),
  ]) = _$CreateEnrolmentPrerequisiteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEnrolmentPrerequisiteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEnrolmentPrerequisiteDto> get serializer =>
      _$CreateEnrolmentPrerequisiteDtoSerializer();
}

class _$CreateEnrolmentPrerequisiteDtoSerializer
    implements PrimitiveSerializer<CreateEnrolmentPrerequisiteDto> {
  @override
  final Iterable<Type> types = const [
    CreateEnrolmentPrerequisiteDto,
    _$CreateEnrolmentPrerequisiteDto,
  ];

  @override
  final String wireName = r'CreateEnrolmentPrerequisiteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEnrolmentPrerequisiteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'prerequisite_kind';
    yield serializers.serialize(
      object.prerequisiteKind,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEnrolmentPrerequisiteDto object, {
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
    required CreateEnrolmentPrerequisiteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'prerequisite_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prerequisiteKind = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEnrolmentPrerequisiteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEnrolmentPrerequisiteDtoBuilder();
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
