//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_outcome_access_dto.g.dart';

/// InstitutionModelOutcomeAccessDto
///
/// Properties:
/// * [outcome]
/// * [allowed]
/// * [refusal]
@BuiltValue()
abstract class InstitutionModelOutcomeAccessDto
    implements
        Built<
          InstitutionModelOutcomeAccessDto,
          InstitutionModelOutcomeAccessDtoBuilder
        > {
  @BuiltValueField(wireName: r'outcome')
  InstitutionModelOutcomeAccessDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  registration,  research,  transcript,  exams,  tvet_competency,  };

  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  @BuiltValueField(wireName: r'refusal')
  InstitutionModelOutcomeAccessDtoRefusalEnum? get refusal;
  // enum refusalEnum {  outcome_not_approved,  family_inheritance_refused,  };

  InstitutionModelOutcomeAccessDto._();

  factory InstitutionModelOutcomeAccessDto([
    void updates(InstitutionModelOutcomeAccessDtoBuilder b),
  ]) = _$InstitutionModelOutcomeAccessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelOutcomeAccessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelOutcomeAccessDto> get serializer =>
      _$InstitutionModelOutcomeAccessDtoSerializer();
}

class _$InstitutionModelOutcomeAccessDtoSerializer
    implements PrimitiveSerializer<InstitutionModelOutcomeAccessDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelOutcomeAccessDto,
    _$InstitutionModelOutcomeAccessDto,
  ];

  @override
  final String wireName = r'InstitutionModelOutcomeAccessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelOutcomeAccessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        InstitutionModelOutcomeAccessDtoOutcomeEnum,
      ),
    );
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    yield r'refusal';
    yield object.refusal == null
        ? null
        : serializers.serialize(
            object.refusal,
            specifiedType: const FullType.nullable(
              InstitutionModelOutcomeAccessDtoRefusalEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelOutcomeAccessDto object, {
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
    required InstitutionModelOutcomeAccessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelOutcomeAccessDtoOutcomeEnum,
                    ),
                  )
                  as InstitutionModelOutcomeAccessDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowed = valueDes;
          break;
        case r'refusal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionModelOutcomeAccessDtoRefusalEnum,
                    ),
                  )
                  as InstitutionModelOutcomeAccessDtoRefusalEnum?;
          if (valueDes == null) continue;
          result.refusal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelOutcomeAccessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelOutcomeAccessDtoBuilder();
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

class InstitutionModelOutcomeAccessDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const InstitutionModelOutcomeAccessDtoOutcomeEnum registration =
      _$institutionModelOutcomeAccessDtoOutcomeEnum_registration;
  @BuiltValueEnumConst(wireName: r'research')
  static const InstitutionModelOutcomeAccessDtoOutcomeEnum research =
      _$institutionModelOutcomeAccessDtoOutcomeEnum_research;
  @BuiltValueEnumConst(wireName: r'transcript')
  static const InstitutionModelOutcomeAccessDtoOutcomeEnum transcript =
      _$institutionModelOutcomeAccessDtoOutcomeEnum_transcript;
  @BuiltValueEnumConst(wireName: r'exams')
  static const InstitutionModelOutcomeAccessDtoOutcomeEnum exams =
      _$institutionModelOutcomeAccessDtoOutcomeEnum_exams;
  @BuiltValueEnumConst(wireName: r'tvet_competency')
  static const InstitutionModelOutcomeAccessDtoOutcomeEnum tvetCompetency =
      _$institutionModelOutcomeAccessDtoOutcomeEnum_tvetCompetency;

  static Serializer<InstitutionModelOutcomeAccessDtoOutcomeEnum>
  get serializer => _$institutionModelOutcomeAccessDtoOutcomeEnumSerializer;

  const InstitutionModelOutcomeAccessDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelOutcomeAccessDtoOutcomeEnum> get values =>
      _$institutionModelOutcomeAccessDtoOutcomeEnumValues;
  static InstitutionModelOutcomeAccessDtoOutcomeEnum valueOf(String name) =>
      _$institutionModelOutcomeAccessDtoOutcomeEnumValueOf(name);
}

class InstitutionModelOutcomeAccessDtoRefusalEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'outcome_not_approved')
  static const InstitutionModelOutcomeAccessDtoRefusalEnum outcomeNotApproved =
      _$institutionModelOutcomeAccessDtoRefusalEnum_outcomeNotApproved;
  @BuiltValueEnumConst(wireName: r'family_inheritance_refused')
  static const InstitutionModelOutcomeAccessDtoRefusalEnum
  familyInheritanceRefused =
      _$institutionModelOutcomeAccessDtoRefusalEnum_familyInheritanceRefused;

  static Serializer<InstitutionModelOutcomeAccessDtoRefusalEnum>
  get serializer => _$institutionModelOutcomeAccessDtoRefusalEnumSerializer;

  const InstitutionModelOutcomeAccessDtoRefusalEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelOutcomeAccessDtoRefusalEnum> get values =>
      _$institutionModelOutcomeAccessDtoRefusalEnumValues;
  static InstitutionModelOutcomeAccessDtoRefusalEnum valueOf(String name) =>
      _$institutionModelOutcomeAccessDtoRefusalEnumValueOf(name);
}
