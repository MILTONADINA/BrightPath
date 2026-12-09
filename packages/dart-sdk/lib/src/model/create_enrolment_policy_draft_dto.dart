//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_enrolment_policy_draft_dto.g.dart';

/// CreateEnrolmentPolicyDraftDto
///
/// Properties:
/// * [organizationId] - School (organization) the policy version belongs to
/// * [prerequisiteKinds] - Prerequisite kinds that count as an authorized basis for enrolment (school-supplied; no default)
/// * [intentId] - Client intent id. A retry with the same intent returns the same draft; reusing it for different content is refused.
@BuiltValue()
abstract class CreateEnrolmentPolicyDraftDto
    implements
        Built<
          CreateEnrolmentPolicyDraftDto,
          CreateEnrolmentPolicyDraftDtoBuilder
        > {
  /// School (organization) the policy version belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Prerequisite kinds that count as an authorized basis for enrolment (school-supplied; no default)
  @BuiltValueField(wireName: r'prerequisite_kinds')
  BuiltList<String> get prerequisiteKinds;

  /// Client intent id. A retry with the same intent returns the same draft; reusing it for different content is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateEnrolmentPolicyDraftDto._();

  factory CreateEnrolmentPolicyDraftDto([
    void updates(CreateEnrolmentPolicyDraftDtoBuilder b),
  ]) = _$CreateEnrolmentPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEnrolmentPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEnrolmentPolicyDraftDto> get serializer =>
      _$CreateEnrolmentPolicyDraftDtoSerializer();
}

class _$CreateEnrolmentPolicyDraftDtoSerializer
    implements PrimitiveSerializer<CreateEnrolmentPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreateEnrolmentPolicyDraftDto,
    _$CreateEnrolmentPolicyDraftDto,
  ];

  @override
  final String wireName = r'CreateEnrolmentPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEnrolmentPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'prerequisite_kinds';
    yield serializers.serialize(
      object.prerequisiteKinds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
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
    CreateEnrolmentPolicyDraftDto object, {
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
    required CreateEnrolmentPolicyDraftDtoBuilder result,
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
        case r'prerequisite_kinds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.prerequisiteKinds.replace(valueDes);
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
  CreateEnrolmentPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEnrolmentPolicyDraftDtoBuilder();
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
