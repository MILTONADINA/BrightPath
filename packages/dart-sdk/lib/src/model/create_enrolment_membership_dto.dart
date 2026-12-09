//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_enrolment_membership_dto.g.dart';

/// CreateEnrolmentMembershipDto
///
/// Properties:
/// * [organizationId] - School (organization) the membership is created in
/// * [learnerId] - Learner (student) id
/// * [cohortVersionId] - Published cohort version (academic period is derived from it)
/// * [effectiveFrom] - Effective date of the membership (local calendar date, YYYY-MM-DD)
/// * [prerequisiteRecordId] - Authorized prerequisite record for this learner at this school
/// * [intentId] - Client intent id. Replaying the same intent returns the same membership; reusing it for different content is refused.
@BuiltValue()
abstract class CreateEnrolmentMembershipDto
    implements
        Built<
          CreateEnrolmentMembershipDto,
          CreateEnrolmentMembershipDtoBuilder
        > {
  /// School (organization) the membership is created in
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Learner (student) id
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Published cohort version (academic period is derived from it)
  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  /// Effective date of the membership (local calendar date, YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Authorized prerequisite record for this learner at this school
  @BuiltValueField(wireName: r'prerequisite_record_id')
  String get prerequisiteRecordId;

  /// Client intent id. Replaying the same intent returns the same membership; reusing it for different content is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateEnrolmentMembershipDto._();

  factory CreateEnrolmentMembershipDto([
    void updates(CreateEnrolmentMembershipDtoBuilder b),
  ]) = _$CreateEnrolmentMembershipDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEnrolmentMembershipDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEnrolmentMembershipDto> get serializer =>
      _$CreateEnrolmentMembershipDtoSerializer();
}

class _$CreateEnrolmentMembershipDtoSerializer
    implements PrimitiveSerializer<CreateEnrolmentMembershipDto> {
  @override
  final Iterable<Type> types = const [
    CreateEnrolmentMembershipDto,
    _$CreateEnrolmentMembershipDto,
  ];

  @override
  final String wireName = r'CreateEnrolmentMembershipDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEnrolmentMembershipDto object, {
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
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'prerequisite_record_id';
    yield serializers.serialize(
      object.prerequisiteRecordId,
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
    CreateEnrolmentMembershipDto object, {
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
    required CreateEnrolmentMembershipDtoBuilder result,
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
        case r'cohort_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortVersionId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'prerequisite_record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prerequisiteRecordId = valueDes;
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
  CreateEnrolmentMembershipDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEnrolmentMembershipDtoBuilder();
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
