//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_onboard_dto.g.dart';

/// LearnerOnboardDto
///
/// Properties:
/// * [mode] - validate: report the outcome and every refusal with no effect; commit: create or reconcile the learner, then enrol
/// * [learnerNumber] - School learner number: the unique key. A name-only match never merges two learners.
/// * [firstName] - Given name. May be empty only when last_name is given.
/// * [middleName]
/// * [lastName] - Family name. May be empty only when first_name is given.
/// * [dateOfBirth] - Date of birth (YYYY-MM-DD). Required by the current learner record schema; see the LB-08 open question.
/// * [gender] - Sex/gender. Required by the current learner record schema; see the LB-08 open question.
/// * [cohortVersionId] - Published cohort version; the academic period is derived from it
/// * [effectiveFrom] - Effective date of the membership (local calendar date, YYYY-MM-DD)
/// * [intentId] - Required when mode=commit. A retry with the same intent returns the same outcome with no second effect; reuse for different content is refused.
@BuiltValue()
abstract class LearnerOnboardDto
    implements Built<LearnerOnboardDto, LearnerOnboardDtoBuilder> {
  /// validate: report the outcome and every refusal with no effect; commit: create or reconcile the learner, then enrol
  @BuiltValueField(wireName: r'mode')
  LearnerOnboardDtoModeEnum get mode;
  // enum modeEnum {  validate,  commit,  };

  /// School learner number: the unique key. A name-only match never merges two learners.
  @BuiltValueField(wireName: r'learner_number')
  String get learnerNumber;

  /// Given name. May be empty only when last_name is given.
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'middle_name')
  String? get middleName;

  /// Family name. May be empty only when first_name is given.
  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  /// Date of birth (YYYY-MM-DD). Required by the current learner record schema; see the LB-08 open question.
  @BuiltValueField(wireName: r'date_of_birth')
  String get dateOfBirth;

  /// Sex/gender. Required by the current learner record schema; see the LB-08 open question.
  @BuiltValueField(wireName: r'gender')
  LearnerOnboardDtoGenderEnum get gender;
  // enum genderEnum {  male,  female,  other,  prefer_not_to_say,  };

  /// Published cohort version; the academic period is derived from it
  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  /// Effective date of the membership (local calendar date, YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Required when mode=commit. A retry with the same intent returns the same outcome with no second effect; reuse for different content is refused.
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  LearnerOnboardDto._();

  factory LearnerOnboardDto([void updates(LearnerOnboardDtoBuilder b)]) =
      _$LearnerOnboardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerOnboardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerOnboardDto> get serializer =>
      _$LearnerOnboardDtoSerializer();
}

class _$LearnerOnboardDtoSerializer
    implements PrimitiveSerializer<LearnerOnboardDto> {
  @override
  final Iterable<Type> types = const [LearnerOnboardDto, _$LearnerOnboardDto];

  @override
  final String wireName = r'LearnerOnboardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerOnboardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(LearnerOnboardDtoModeEnum),
    );
    yield r'learner_number';
    yield serializers.serialize(
      object.learnerNumber,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    if (object.middleName != null) {
      yield r'middle_name';
      yield serializers.serialize(
        object.middleName,
        specifiedType: const FullType(String),
      );
    }
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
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
      specifiedType: const FullType(LearnerOnboardDtoGenderEnum),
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
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerOnboardDto object, {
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
    required LearnerOnboardDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerOnboardDtoModeEnum),
          ) as LearnerOnboardDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'learner_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerNumber = valueDes;
          break;
        case r'first_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.firstName = valueDes;
          break;
        case r'middle_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.middleName = valueDes;
          break;
        case r'last_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.lastName = valueDes;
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
            specifiedType: const FullType(LearnerOnboardDtoGenderEnum),
          ) as LearnerOnboardDtoGenderEnum;
          result.gender = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortVersionId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  LearnerOnboardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerOnboardDtoBuilder();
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

class LearnerOnboardDtoModeEnum extends EnumClass {
  /// validate: report the outcome and every refusal with no effect; commit: create or reconcile the learner, then enrol
  @BuiltValueEnumConst(wireName: r'validate')
  static const LearnerOnboardDtoModeEnum validate =
      _$learnerOnboardDtoModeEnum_validate;

  /// validate: report the outcome and every refusal with no effect; commit: create or reconcile the learner, then enrol
  @BuiltValueEnumConst(wireName: r'commit')
  static const LearnerOnboardDtoModeEnum commit =
      _$learnerOnboardDtoModeEnum_commit;

  static Serializer<LearnerOnboardDtoModeEnum> get serializer =>
      _$learnerOnboardDtoModeEnumSerializer;

  const LearnerOnboardDtoModeEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardDtoModeEnum> get values =>
      _$learnerOnboardDtoModeEnumValues;
  static LearnerOnboardDtoModeEnum valueOf(String name) =>
      _$learnerOnboardDtoModeEnumValueOf(name);
}

class LearnerOnboardDtoGenderEnum extends EnumClass {
  /// Sex/gender. Required by the current learner record schema; see the LB-08 open question.
  @BuiltValueEnumConst(wireName: r'male')
  static const LearnerOnboardDtoGenderEnum male =
      _$learnerOnboardDtoGenderEnum_male;

  /// Sex/gender. Required by the current learner record schema; see the LB-08 open question.
  @BuiltValueEnumConst(wireName: r'female')
  static const LearnerOnboardDtoGenderEnum female =
      _$learnerOnboardDtoGenderEnum_female;

  /// Sex/gender. Required by the current learner record schema; see the LB-08 open question.
  @BuiltValueEnumConst(wireName: r'other')
  static const LearnerOnboardDtoGenderEnum other =
      _$learnerOnboardDtoGenderEnum_other;

  /// Sex/gender. Required by the current learner record schema; see the LB-08 open question.
  @BuiltValueEnumConst(wireName: r'prefer_not_to_say')
  static const LearnerOnboardDtoGenderEnum preferNotToSay =
      _$learnerOnboardDtoGenderEnum_preferNotToSay;

  static Serializer<LearnerOnboardDtoGenderEnum> get serializer =>
      _$learnerOnboardDtoGenderEnumSerializer;

  const LearnerOnboardDtoGenderEnum._(String name) : super(name);

  static BuiltSet<LearnerOnboardDtoGenderEnum> get values =>
      _$learnerOnboardDtoGenderEnumValues;
  static LearnerOnboardDtoGenderEnum valueOf(String name) =>
      _$learnerOnboardDtoGenderEnumValueOf(name);
}
