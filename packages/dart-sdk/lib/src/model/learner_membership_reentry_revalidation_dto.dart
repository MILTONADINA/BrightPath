//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_reentry_revalidation_dto.g.dart';

/// LearnerMembershipReentryRevalidationDto
///
/// Properties:
/// * [identity] - Live learner of this school leaf
/// * [school] - Prior membership, policy and cohort all belong to the caller leaf
/// * [period] - Target cohort is a published cohort version of a current period
/// * [capacity] - Counted from authoritative active memberships under a cohort lock
/// * [relationships] - No guardian, payer, pickup or consent grant is copied; relationships are re-established through feature 21
@BuiltValue()
abstract class LearnerMembershipReentryRevalidationDto
    implements
        Built<
          LearnerMembershipReentryRevalidationDto,
          LearnerMembershipReentryRevalidationDtoBuilder
        > {
  /// Live learner of this school leaf
  @BuiltValueField(wireName: r'identity')
  LearnerMembershipReentryRevalidationDtoIdentityEnum get identity;
  // enum identityEnum {  verified,  };

  /// Prior membership, policy and cohort all belong to the caller leaf
  @BuiltValueField(wireName: r'school')
  LearnerMembershipReentryRevalidationDtoSchoolEnum get school;
  // enum schoolEnum {  verified,  };

  /// Target cohort is a published cohort version of a current period
  @BuiltValueField(wireName: r'period')
  LearnerMembershipReentryRevalidationDtoPeriodEnum get period;
  // enum periodEnum {  verified,  };

  /// Counted from authoritative active memberships under a cohort lock
  @BuiltValueField(wireName: r'capacity')
  LearnerMembershipReentryRevalidationDtoCapacityEnum get capacity;
  // enum capacityEnum {  verified,  };

  /// No guardian, payer, pickup or consent grant is copied; relationships are re-established through feature 21
  @BuiltValueField(wireName: r'relationships')
  LearnerMembershipReentryRevalidationDtoRelationshipsEnum get relationships;
  // enum relationshipsEnum {  not_inherited,  };

  LearnerMembershipReentryRevalidationDto._();

  factory LearnerMembershipReentryRevalidationDto([
    void updates(LearnerMembershipReentryRevalidationDtoBuilder b),
  ]) = _$LearnerMembershipReentryRevalidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipReentryRevalidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipReentryRevalidationDto> get serializer =>
      _$LearnerMembershipReentryRevalidationDtoSerializer();
}

class _$LearnerMembershipReentryRevalidationDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipReentryRevalidationDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipReentryRevalidationDto,
    _$LearnerMembershipReentryRevalidationDto,
  ];

  @override
  final String wireName = r'LearnerMembershipReentryRevalidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipReentryRevalidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'identity';
    yield serializers.serialize(
      object.identity,
      specifiedType: const FullType(
        LearnerMembershipReentryRevalidationDtoIdentityEnum,
      ),
    );
    yield r'school';
    yield serializers.serialize(
      object.school,
      specifiedType: const FullType(
        LearnerMembershipReentryRevalidationDtoSchoolEnum,
      ),
    );
    yield r'period';
    yield serializers.serialize(
      object.period,
      specifiedType: const FullType(
        LearnerMembershipReentryRevalidationDtoPeriodEnum,
      ),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(
        LearnerMembershipReentryRevalidationDtoCapacityEnum,
      ),
    );
    yield r'relationships';
    yield serializers.serialize(
      object.relationships,
      specifiedType: const FullType(
        LearnerMembershipReentryRevalidationDtoRelationshipsEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipReentryRevalidationDto object, {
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
    required LearnerMembershipReentryRevalidationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'identity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipReentryRevalidationDtoIdentityEnum,
                    ),
                  )
                  as LearnerMembershipReentryRevalidationDtoIdentityEnum;
          result.identity = valueDes;
          break;
        case r'school':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipReentryRevalidationDtoSchoolEnum,
                    ),
                  )
                  as LearnerMembershipReentryRevalidationDtoSchoolEnum;
          result.school = valueDes;
          break;
        case r'period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipReentryRevalidationDtoPeriodEnum,
                    ),
                  )
                  as LearnerMembershipReentryRevalidationDtoPeriodEnum;
          result.period = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipReentryRevalidationDtoCapacityEnum,
                    ),
                  )
                  as LearnerMembershipReentryRevalidationDtoCapacityEnum;
          result.capacity = valueDes;
          break;
        case r'relationships':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipReentryRevalidationDtoRelationshipsEnum,
                    ),
                  )
                  as LearnerMembershipReentryRevalidationDtoRelationshipsEnum;
          result.relationships = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipReentryRevalidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipReentryRevalidationDtoBuilder();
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

class LearnerMembershipReentryRevalidationDtoIdentityEnum extends EnumClass {
  /// Live learner of this school leaf
  @BuiltValueEnumConst(wireName: r'verified')
  static const LearnerMembershipReentryRevalidationDtoIdentityEnum verified =
      _$learnerMembershipReentryRevalidationDtoIdentityEnum_verified;

  static Serializer<LearnerMembershipReentryRevalidationDtoIdentityEnum>
  get serializer =>
      _$learnerMembershipReentryRevalidationDtoIdentityEnumSerializer;

  const LearnerMembershipReentryRevalidationDtoIdentityEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipReentryRevalidationDtoIdentityEnum>
  get values => _$learnerMembershipReentryRevalidationDtoIdentityEnumValues;
  static LearnerMembershipReentryRevalidationDtoIdentityEnum valueOf(
    String name,
  ) => _$learnerMembershipReentryRevalidationDtoIdentityEnumValueOf(name);
}

class LearnerMembershipReentryRevalidationDtoSchoolEnum extends EnumClass {
  /// Prior membership, policy and cohort all belong to the caller leaf
  @BuiltValueEnumConst(wireName: r'verified')
  static const LearnerMembershipReentryRevalidationDtoSchoolEnum verified =
      _$learnerMembershipReentryRevalidationDtoSchoolEnum_verified;

  static Serializer<LearnerMembershipReentryRevalidationDtoSchoolEnum>
  get serializer =>
      _$learnerMembershipReentryRevalidationDtoSchoolEnumSerializer;

  const LearnerMembershipReentryRevalidationDtoSchoolEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipReentryRevalidationDtoSchoolEnum>
  get values => _$learnerMembershipReentryRevalidationDtoSchoolEnumValues;
  static LearnerMembershipReentryRevalidationDtoSchoolEnum valueOf(
    String name,
  ) => _$learnerMembershipReentryRevalidationDtoSchoolEnumValueOf(name);
}

class LearnerMembershipReentryRevalidationDtoPeriodEnum extends EnumClass {
  /// Target cohort is a published cohort version of a current period
  @BuiltValueEnumConst(wireName: r'verified')
  static const LearnerMembershipReentryRevalidationDtoPeriodEnum verified =
      _$learnerMembershipReentryRevalidationDtoPeriodEnum_verified;

  static Serializer<LearnerMembershipReentryRevalidationDtoPeriodEnum>
  get serializer =>
      _$learnerMembershipReentryRevalidationDtoPeriodEnumSerializer;

  const LearnerMembershipReentryRevalidationDtoPeriodEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipReentryRevalidationDtoPeriodEnum>
  get values => _$learnerMembershipReentryRevalidationDtoPeriodEnumValues;
  static LearnerMembershipReentryRevalidationDtoPeriodEnum valueOf(
    String name,
  ) => _$learnerMembershipReentryRevalidationDtoPeriodEnumValueOf(name);
}

class LearnerMembershipReentryRevalidationDtoCapacityEnum extends EnumClass {
  /// Counted from authoritative active memberships under a cohort lock
  @BuiltValueEnumConst(wireName: r'verified')
  static const LearnerMembershipReentryRevalidationDtoCapacityEnum verified =
      _$learnerMembershipReentryRevalidationDtoCapacityEnum_verified;

  static Serializer<LearnerMembershipReentryRevalidationDtoCapacityEnum>
  get serializer =>
      _$learnerMembershipReentryRevalidationDtoCapacityEnumSerializer;

  const LearnerMembershipReentryRevalidationDtoCapacityEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipReentryRevalidationDtoCapacityEnum>
  get values => _$learnerMembershipReentryRevalidationDtoCapacityEnumValues;
  static LearnerMembershipReentryRevalidationDtoCapacityEnum valueOf(
    String name,
  ) => _$learnerMembershipReentryRevalidationDtoCapacityEnumValueOf(name);
}

class LearnerMembershipReentryRevalidationDtoRelationshipsEnum
    extends EnumClass {
  /// No guardian, payer, pickup or consent grant is copied; relationships are re-established through feature 21
  @BuiltValueEnumConst(wireName: r'not_inherited')
  static const LearnerMembershipReentryRevalidationDtoRelationshipsEnum
  notInherited =
      _$learnerMembershipReentryRevalidationDtoRelationshipsEnum_notInherited;

  static Serializer<LearnerMembershipReentryRevalidationDtoRelationshipsEnum>
  get serializer =>
      _$learnerMembershipReentryRevalidationDtoRelationshipsEnumSerializer;

  const LearnerMembershipReentryRevalidationDtoRelationshipsEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipReentryRevalidationDtoRelationshipsEnum>
  get values =>
      _$learnerMembershipReentryRevalidationDtoRelationshipsEnumValues;
  static LearnerMembershipReentryRevalidationDtoRelationshipsEnum valueOf(
    String name,
  ) => _$learnerMembershipReentryRevalidationDtoRelationshipsEnumValueOf(name);
}
