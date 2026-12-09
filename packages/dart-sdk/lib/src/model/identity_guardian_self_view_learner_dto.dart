//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_guardian_self_view_learner_dto.g.dart';

/// IdentityGuardianSelfViewLearnerDto
///
/// Properties:
/// * [learnerId]
/// * [organizationId] - Leaf school the live relationships are held at
/// * [purposes] - Live, admitted relationship purposes at this school
@BuiltValue()
abstract class IdentityGuardianSelfViewLearnerDto
    implements
        Built<
          IdentityGuardianSelfViewLearnerDto,
          IdentityGuardianSelfViewLearnerDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Leaf school the live relationships are held at
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Live, admitted relationship purposes at this school
  @BuiltValueField(wireName: r'purposes')
  BuiltList<IdentityGuardianSelfViewLearnerDtoPurposesEnum> get purposes;
  // enum purposesEnum {  guardian,  payer,  sponsor,  pickup,  emergency_contact,  communication,  };

  IdentityGuardianSelfViewLearnerDto._();

  factory IdentityGuardianSelfViewLearnerDto([
    void updates(IdentityGuardianSelfViewLearnerDtoBuilder b),
  ]) = _$IdentityGuardianSelfViewLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityGuardianSelfViewLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityGuardianSelfViewLearnerDto> get serializer =>
      _$IdentityGuardianSelfViewLearnerDtoSerializer();
}

class _$IdentityGuardianSelfViewLearnerDtoSerializer
    implements PrimitiveSerializer<IdentityGuardianSelfViewLearnerDto> {
  @override
  final Iterable<Type> types = const [
    IdentityGuardianSelfViewLearnerDto,
    _$IdentityGuardianSelfViewLearnerDto,
  ];

  @override
  final String wireName = r'IdentityGuardianSelfViewLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityGuardianSelfViewLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [
        FullType(IdentityGuardianSelfViewLearnerDtoPurposesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityGuardianSelfViewLearnerDto object, {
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
    required IdentityGuardianSelfViewLearnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IdentityGuardianSelfViewLearnerDtoPurposesEnum),
                    ]),
                  )
                  as BuiltList<IdentityGuardianSelfViewLearnerDtoPurposesEnum>;
          result.purposes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityGuardianSelfViewLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityGuardianSelfViewLearnerDtoBuilder();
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

class IdentityGuardianSelfViewLearnerDtoPurposesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian')
  static const IdentityGuardianSelfViewLearnerDtoPurposesEnum guardian =
      _$identityGuardianSelfViewLearnerDtoPurposesEnum_guardian;
  @BuiltValueEnumConst(wireName: r'payer')
  static const IdentityGuardianSelfViewLearnerDtoPurposesEnum payer =
      _$identityGuardianSelfViewLearnerDtoPurposesEnum_payer;
  @BuiltValueEnumConst(wireName: r'sponsor')
  static const IdentityGuardianSelfViewLearnerDtoPurposesEnum sponsor =
      _$identityGuardianSelfViewLearnerDtoPurposesEnum_sponsor;
  @BuiltValueEnumConst(wireName: r'pickup')
  static const IdentityGuardianSelfViewLearnerDtoPurposesEnum pickup =
      _$identityGuardianSelfViewLearnerDtoPurposesEnum_pickup;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const IdentityGuardianSelfViewLearnerDtoPurposesEnum emergencyContact =
      _$identityGuardianSelfViewLearnerDtoPurposesEnum_emergencyContact;
  @BuiltValueEnumConst(wireName: r'communication')
  static const IdentityGuardianSelfViewLearnerDtoPurposesEnum communication =
      _$identityGuardianSelfViewLearnerDtoPurposesEnum_communication;

  static Serializer<IdentityGuardianSelfViewLearnerDtoPurposesEnum>
  get serializer => _$identityGuardianSelfViewLearnerDtoPurposesEnumSerializer;

  const IdentityGuardianSelfViewLearnerDtoPurposesEnum._(String name)
    : super(name);

  static BuiltSet<IdentityGuardianSelfViewLearnerDtoPurposesEnum> get values =>
      _$identityGuardianSelfViewLearnerDtoPurposesEnumValues;
  static IdentityGuardianSelfViewLearnerDtoPurposesEnum valueOf(String name) =>
      _$identityGuardianSelfViewLearnerDtoPurposesEnumValueOf(name);
}
