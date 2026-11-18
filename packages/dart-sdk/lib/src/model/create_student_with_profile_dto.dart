//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_student_with_profile_dto.g.dart';

/// CreateStudentWithProfileDto
///
/// Properties:
/// * [pFullName] - Full name; a single name is valid
/// * [pEmail]
/// * [pPhone]
/// * [pDateOfBirth]
/// * [pGender]
/// * [pAdmissionNumber]
/// * [pAdmissionDate]
/// * [pGuardianName]
/// * [pGuardianPhone]
/// * [pGuardianEmail]
/// * [pGuardianRelationship]
/// * [pGuardianId] - Existing guardian to link (same school). Needed to reuse a guardian whose phone or email matches; otherwise 409.
/// * [pMedicalInfo]
@BuiltValue()
abstract class CreateStudentWithProfileDto
    implements
        Built<CreateStudentWithProfileDto, CreateStudentWithProfileDtoBuilder> {
  /// Full name; a single name is valid
  @BuiltValueField(wireName: r'p_full_name')
  String get pFullName;

  @BuiltValueField(wireName: r'p_email')
  String get pEmail;

  @BuiltValueField(wireName: r'p_phone')
  String get pPhone;

  @BuiltValueField(wireName: r'p_date_of_birth')
  String? get pDateOfBirth;

  @BuiltValueField(wireName: r'p_gender')
  CreateStudentWithProfileDtoPGenderEnum get pGender;
  // enum pGenderEnum {  male,  female,  other,  prefer_not_to_say,  };

  @BuiltValueField(wireName: r'p_admission_number')
  String get pAdmissionNumber;

  @BuiltValueField(wireName: r'p_admission_date')
  String get pAdmissionDate;

  @BuiltValueField(wireName: r'p_guardian_name')
  String get pGuardianName;

  @BuiltValueField(wireName: r'p_guardian_phone')
  String get pGuardianPhone;

  @BuiltValueField(wireName: r'p_guardian_email')
  String get pGuardianEmail;

  @BuiltValueField(wireName: r'p_guardian_relationship')
  String get pGuardianRelationship;

  /// Existing guardian to link (same school). Needed to reuse a guardian whose phone or email matches; otherwise 409.
  @BuiltValueField(wireName: r'p_guardian_id')
  String? get pGuardianId;

  @BuiltValueField(wireName: r'p_medical_info')
  String? get pMedicalInfo;

  CreateStudentWithProfileDto._();

  factory CreateStudentWithProfileDto([
    void updates(CreateStudentWithProfileDtoBuilder b),
  ]) = _$CreateStudentWithProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateStudentWithProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateStudentWithProfileDto> get serializer =>
      _$CreateStudentWithProfileDtoSerializer();
}

class _$CreateStudentWithProfileDtoSerializer
    implements PrimitiveSerializer<CreateStudentWithProfileDto> {
  @override
  final Iterable<Type> types = const [
    CreateStudentWithProfileDto,
    _$CreateStudentWithProfileDto,
  ];

  @override
  final String wireName = r'CreateStudentWithProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateStudentWithProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'p_full_name';
    yield serializers.serialize(
      object.pFullName,
      specifiedType: const FullType(String),
    );
    yield r'p_email';
    yield serializers.serialize(
      object.pEmail,
      specifiedType: const FullType(String),
    );
    yield r'p_phone';
    yield serializers.serialize(
      object.pPhone,
      specifiedType: const FullType(String),
    );
    if (object.pDateOfBirth != null) {
      yield r'p_date_of_birth';
      yield serializers.serialize(
        object.pDateOfBirth,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'p_gender';
    yield serializers.serialize(
      object.pGender,
      specifiedType: const FullType(CreateStudentWithProfileDtoPGenderEnum),
    );
    yield r'p_admission_number';
    yield serializers.serialize(
      object.pAdmissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'p_admission_date';
    yield serializers.serialize(
      object.pAdmissionDate,
      specifiedType: const FullType(String),
    );
    yield r'p_guardian_name';
    yield serializers.serialize(
      object.pGuardianName,
      specifiedType: const FullType(String),
    );
    yield r'p_guardian_phone';
    yield serializers.serialize(
      object.pGuardianPhone,
      specifiedType: const FullType(String),
    );
    yield r'p_guardian_email';
    yield serializers.serialize(
      object.pGuardianEmail,
      specifiedType: const FullType(String),
    );
    yield r'p_guardian_relationship';
    yield serializers.serialize(
      object.pGuardianRelationship,
      specifiedType: const FullType(String),
    );
    if (object.pGuardianId != null) {
      yield r'p_guardian_id';
      yield serializers.serialize(
        object.pGuardianId,
        specifiedType: const FullType(String),
      );
    }
    if (object.pMedicalInfo != null) {
      yield r'p_medical_info';
      yield serializers.serialize(
        object.pMedicalInfo,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateStudentWithProfileDto object, {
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
    required CreateStudentWithProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'p_full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pFullName = valueDes;
          break;
        case r'p_email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pEmail = valueDes;
          break;
        case r'p_phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pPhone = valueDes;
          break;
        case r'p_date_of_birth':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.pDateOfBirth = valueDes;
          break;
        case r'p_gender':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              CreateStudentWithProfileDtoPGenderEnum,
            ),
          ) as CreateStudentWithProfileDtoPGenderEnum;
          result.pGender = valueDes;
          break;
        case r'p_admission_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pAdmissionNumber = valueDes;
          break;
        case r'p_admission_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pAdmissionDate = valueDes;
          break;
        case r'p_guardian_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pGuardianName = valueDes;
          break;
        case r'p_guardian_phone':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pGuardianPhone = valueDes;
          break;
        case r'p_guardian_email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pGuardianEmail = valueDes;
          break;
        case r'p_guardian_relationship':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pGuardianRelationship = valueDes;
          break;
        case r'p_guardian_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pGuardianId = valueDes;
          break;
        case r'p_medical_info':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.pMedicalInfo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateStudentWithProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateStudentWithProfileDtoBuilder();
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

class CreateStudentWithProfileDtoPGenderEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'male')
  static const CreateStudentWithProfileDtoPGenderEnum male =
      _$createStudentWithProfileDtoPGenderEnum_male;
  @BuiltValueEnumConst(wireName: r'female')
  static const CreateStudentWithProfileDtoPGenderEnum female =
      _$createStudentWithProfileDtoPGenderEnum_female;
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateStudentWithProfileDtoPGenderEnum other =
      _$createStudentWithProfileDtoPGenderEnum_other;
  @BuiltValueEnumConst(wireName: r'prefer_not_to_say')
  static const CreateStudentWithProfileDtoPGenderEnum preferNotToSay =
      _$createStudentWithProfileDtoPGenderEnum_preferNotToSay;

  static Serializer<CreateStudentWithProfileDtoPGenderEnum> get serializer =>
      _$createStudentWithProfileDtoPGenderEnumSerializer;

  const CreateStudentWithProfileDtoPGenderEnum._(String name) : super(name);

  static BuiltSet<CreateStudentWithProfileDtoPGenderEnum> get values =>
      _$createStudentWithProfileDtoPGenderEnumValues;
  static CreateStudentWithProfileDtoPGenderEnum valueOf(String name) =>
      _$createStudentWithProfileDtoPGenderEnumValueOf(name);
}
