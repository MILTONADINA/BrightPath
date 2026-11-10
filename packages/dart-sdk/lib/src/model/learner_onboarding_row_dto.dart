//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_onboarding_row_dto.g.dart';

/// LearnerOnboardingRowDto
///
/// Properties:
/// * [intentId] - Client-generated UUID for this learner. Resend the same value to restart a batch without creating a duplicate learner.
/// * [firstName] - Learner first name
/// * [lastName] - Learner last name
/// * [admissionNumber] - School admission number
/// * [dateOfBirth] - Date of birth (ISO 8601)
/// * [gender] - Gender
@BuiltValue()
abstract class LearnerOnboardingRowDto
    implements Built<LearnerOnboardingRowDto, LearnerOnboardingRowDtoBuilder> {
  /// Client-generated UUID for this learner. Resend the same value to restart a batch without creating a duplicate learner.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner first name
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  /// Learner last name
  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  /// School admission number
  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  /// Date of birth (ISO 8601)
  @BuiltValueField(wireName: r'date_of_birth')
  String get dateOfBirth;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  LearnerOnboardingRowDtoGenderEnum get gender;
  // enum genderEnum {  male,  female,  other,  prefer_not_to_say,  };

  LearnerOnboardingRowDto._();

  factory LearnerOnboardingRowDto([
    void updates(LearnerOnboardingRowDtoBuilder b),
  ]) = _$LearnerOnboardingRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerOnboardingRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerOnboardingRowDto> get serializer =>
      _$LearnerOnboardingRowDtoSerializer();
}

class _$LearnerOnboardingRowDtoSerializer
    implements PrimitiveSerializer<LearnerOnboardingRowDto> {
  @override
  final Iterable<Type> types = const [
    LearnerOnboardingRowDto,
    _$LearnerOnboardingRowDto,
  ];

  @override
  final String wireName = r'LearnerOnboardingRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerOnboardingRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'date_of_birth';
    yield serializers.serialize(
      object.dateOfBirth,
      specifiedType: const FullType(String),
    );
    yield r'gender';
    yield serializers.serialize(
      object.gender,
      specifiedType: const FullType(LearnerOnboardingRowDtoGenderEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerOnboardingRowDto object, {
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
    required LearnerOnboardingRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'first_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.lastName = valueDes;
          break;
        case r'admission_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.admissionNumber = valueDes;
          break;
        case r'date_of_birth':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dateOfBirth = valueDes;
          break;
        case r'gender':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerOnboardingRowDtoGenderEnum),
          ) as LearnerOnboardingRowDtoGenderEnum;
          result.gender = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerOnboardingRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerOnboardingRowDtoBuilder();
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

class LearnerOnboardingRowDtoGenderEnum extends EnumClass {
  /// Gender
  @BuiltValueEnumConst(wireName: r'male')
  static const LearnerOnboardingRowDtoGenderEnum male =
      _$learnerOnboardingRowDtoGenderEnum_male;

  /// Gender
  @BuiltValueEnumConst(wireName: r'female')
  static const LearnerOnboardingRowDtoGenderEnum female =
      _$learnerOnboardingRowDtoGenderEnum_female;

  /// Gender
  @BuiltValueEnumConst(wireName: r'other')
  static const LearnerOnboardingRowDtoGenderEnum other =
      _$learnerOnboardingRowDtoGenderEnum_other;

  /// Gender
  @BuiltValueEnumConst(wireName: r'prefer_not_to_say')
  static const LearnerOnboardingRowDtoGenderEnum preferNotToSay =
      _$learnerOnboardingRowDtoGenderEnum_preferNotToSay;

  static Serializer<LearnerOnboardingRowDtoGenderEnum> get serializer =>
      _$learnerOnboardingRowDtoGenderEnumSerializer;

  const LearnerOnboardingRowDtoGenderEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardingRowDtoGenderEnum> get values =>
      _$learnerOnboardingRowDtoGenderEnumValues;
  static LearnerOnboardingRowDtoGenderEnum valueOf(String name) =>
      _$learnerOnboardingRowDtoGenderEnumValueOf(name);
}
