//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_provisioned_student_dto.g.dart';

/// CreateProvisionedStudentDto
///
/// Properties:
/// * [firstName] - Student given name. May be empty only when last_name is given; at least one name part is required.
/// * [middleName] - Student middle name
/// * [lastName] - Student family name (optional; single-part names are valid)
/// * [preferredName] - Preferred / nickname
/// * [admissionNumber] - Unique admission number
/// * [dateOfBirth] - Date of birth (ISO 8601)
/// * [gender] - Gender
/// * [nationality] - Nationality (ISO 3166-1 alpha-2)
/// * [nationalId] - National ID or birth certificate number
/// * [email] - Student email address
/// * [phone] - Student phone number
/// * [specialNeeds] - Special needs description
/// * [enrollmentDate] - Enrollment date (ISO 8601)
/// * [guardianId] - Existing guardian to link. Must already be linked to a student of the same school; otherwise 404. Required to reuse a guardian whose phone or email matches (otherwise 409).
/// * [guardianTitle] - Guardian title
/// * [guardianFirstName] - Guardian first name
/// * [guardianLastName] - Guardian last name
/// * [guardianPhone] - Guardian primary phone
/// * [guardianPhoneSecondary] - Guardian secondary phone
/// * [guardianEmail] - Guardian email address
/// * [guardianAddress] - Guardian physical address
/// * [guardianOccupation] - Guardian occupation
/// * [guardianEmployer] - Guardian employer name
/// * [guardianRelationship] - Relationship to student
/// * [bloodGroup] - Blood group
/// * [genotype] - Genotype
/// * [knownAllergies] - Known allergies
/// * [currentMedications] - Current medications
/// * [medicalConditions] - Medical conditions
/// * [disabilities] - Disabilities
/// * [insuranceProvider] - Insurance provider name
/// * [insurancePolicyNumber] - Insurance policy number
/// * [emergencyMedicalContact] - Emergency medical contact
/// * [specialDietaryRequirements] - Special dietary requirements
/// * [classSectionId] - Class section UUID
/// * [academicYearId] - Academic year UUID
/// * [tenantId] - Tenant UUID — ignored if supplied; derived from authenticated user
/// * [organizationId] - Authorized organization receiving the imported student
/// * [profileId] - Fresh profile identity provisioned by the authenticated bulk-account workflow
@BuiltValue()
abstract class CreateProvisionedStudentDto
    implements
        Built<CreateProvisionedStudentDto, CreateProvisionedStudentDtoBuilder> {
  /// Student given name. May be empty only when last_name is given; at least one name part is required.
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  /// Student middle name
  @BuiltValueField(wireName: r'middle_name')
  String? get middleName;

  /// Student family name (optional; single-part names are valid)
  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  /// Preferred / nickname
  @BuiltValueField(wireName: r'preferred_name')
  String? get preferredName;

  /// Unique admission number
  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  /// Date of birth (ISO 8601)
  @BuiltValueField(wireName: r'date_of_birth')
  String get dateOfBirth;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  CreateProvisionedStudentDtoGenderEnum get gender;
  // enum genderEnum {  male,  female,  other,  prefer_not_to_say,  };

  /// Nationality (ISO 3166-1 alpha-2)
  @BuiltValueField(wireName: r'nationality')
  String? get nationality;

  /// National ID or birth certificate number
  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  /// Student email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Student phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Special needs description
  @BuiltValueField(wireName: r'special_needs')
  String? get specialNeeds;

  /// Enrollment date (ISO 8601)
  @BuiltValueField(wireName: r'enrollment_date')
  String get enrollmentDate;

  /// Existing guardian to link. Must already be linked to a student of the same school; otherwise 404. Required to reuse a guardian whose phone or email matches (otherwise 409).
  @BuiltValueField(wireName: r'guardian_id')
  String? get guardianId;

  /// Guardian title
  @BuiltValueField(wireName: r'guardian_title')
  String? get guardianTitle;

  /// Guardian first name
  @BuiltValueField(wireName: r'guardian_first_name')
  String? get guardianFirstName;

  /// Guardian last name
  @BuiltValueField(wireName: r'guardian_last_name')
  String? get guardianLastName;

  /// Guardian primary phone
  @BuiltValueField(wireName: r'guardian_phone')
  String? get guardianPhone;

  /// Guardian secondary phone
  @BuiltValueField(wireName: r'guardian_phone_secondary')
  String? get guardianPhoneSecondary;

  /// Guardian email address
  @BuiltValueField(wireName: r'guardian_email')
  String? get guardianEmail;

  /// Guardian physical address
  @BuiltValueField(wireName: r'guardian_address')
  String? get guardianAddress;

  /// Guardian occupation
  @BuiltValueField(wireName: r'guardian_occupation')
  String? get guardianOccupation;

  /// Guardian employer name
  @BuiltValueField(wireName: r'guardian_employer')
  String? get guardianEmployer;

  /// Relationship to student
  @BuiltValueField(wireName: r'guardian_relationship')
  String? get guardianRelationship;

  /// Blood group
  @BuiltValueField(wireName: r'blood_group')
  CreateProvisionedStudentDtoBloodGroupEnum? get bloodGroup;
  // enum bloodGroupEnum {  A+,  A-,  B+,  B-,  AB+,  AB-,  O+,  O-,  };

  /// Genotype
  @BuiltValueField(wireName: r'genotype')
  CreateProvisionedStudentDtoGenotypeEnum? get genotype;
  // enum genotypeEnum {  AA,  AS,  AC,  SS,  SC,  };

  /// Known allergies
  @BuiltValueField(wireName: r'known_allergies')
  String? get knownAllergies;

  /// Current medications
  @BuiltValueField(wireName: r'current_medications')
  String? get currentMedications;

  /// Medical conditions
  @BuiltValueField(wireName: r'medical_conditions')
  String? get medicalConditions;

  /// Disabilities
  @BuiltValueField(wireName: r'disabilities')
  String? get disabilities;

  /// Insurance provider name
  @BuiltValueField(wireName: r'insurance_provider')
  String? get insuranceProvider;

  /// Insurance policy number
  @BuiltValueField(wireName: r'insurance_policy_number')
  String? get insurancePolicyNumber;

  /// Emergency medical contact
  @BuiltValueField(wireName: r'emergency_medical_contact')
  String? get emergencyMedicalContact;

  /// Special dietary requirements
  @BuiltValueField(wireName: r'special_dietary_requirements')
  String? get specialDietaryRequirements;

  /// Class section UUID
  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  /// Academic year UUID
  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  /// Tenant UUID — ignored if supplied; derived from authenticated user
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Authorized organization receiving the imported student
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Fresh profile identity provisioned by the authenticated bulk-account workflow
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  CreateProvisionedStudentDto._();

  factory CreateProvisionedStudentDto([
    void updates(CreateProvisionedStudentDtoBuilder b),
  ]) = _$CreateProvisionedStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProvisionedStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProvisionedStudentDto> get serializer =>
      _$CreateProvisionedStudentDtoSerializer();
}

class _$CreateProvisionedStudentDtoSerializer
    implements PrimitiveSerializer<CreateProvisionedStudentDto> {
  @override
  final Iterable<Type> types = const [
    CreateProvisionedStudentDto,
    _$CreateProvisionedStudentDto,
  ];

  @override
  final String wireName = r'CreateProvisionedStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProvisionedStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.lastName != null) {
      yield r'last_name';
      yield serializers.serialize(
        object.lastName,
        specifiedType: const FullType(String),
      );
    }
    if (object.preferredName != null) {
      yield r'preferred_name';
      yield serializers.serialize(
        object.preferredName,
        specifiedType: const FullType(String),
      );
    }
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
      specifiedType: const FullType(CreateProvisionedStudentDtoGenderEnum),
    );
    if (object.nationality != null) {
      yield r'nationality';
      yield serializers.serialize(
        object.nationality,
        specifiedType: const FullType(String),
      );
    }
    if (object.nationalId != null) {
      yield r'national_id';
      yield serializers.serialize(
        object.nationalId,
        specifiedType: const FullType(String),
      );
    }
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.specialNeeds != null) {
      yield r'special_needs';
      yield serializers.serialize(
        object.specialNeeds,
        specifiedType: const FullType(String),
      );
    }
    yield r'enrollment_date';
    yield serializers.serialize(
      object.enrollmentDate,
      specifiedType: const FullType(String),
    );
    if (object.guardianId != null) {
      yield r'guardian_id';
      yield serializers.serialize(
        object.guardianId,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianTitle != null) {
      yield r'guardian_title';
      yield serializers.serialize(
        object.guardianTitle,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianFirstName != null) {
      yield r'guardian_first_name';
      yield serializers.serialize(
        object.guardianFirstName,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianLastName != null) {
      yield r'guardian_last_name';
      yield serializers.serialize(
        object.guardianLastName,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianPhone != null) {
      yield r'guardian_phone';
      yield serializers.serialize(
        object.guardianPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianPhoneSecondary != null) {
      yield r'guardian_phone_secondary';
      yield serializers.serialize(
        object.guardianPhoneSecondary,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianEmail != null) {
      yield r'guardian_email';
      yield serializers.serialize(
        object.guardianEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianAddress != null) {
      yield r'guardian_address';
      yield serializers.serialize(
        object.guardianAddress,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianOccupation != null) {
      yield r'guardian_occupation';
      yield serializers.serialize(
        object.guardianOccupation,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianEmployer != null) {
      yield r'guardian_employer';
      yield serializers.serialize(
        object.guardianEmployer,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianRelationship != null) {
      yield r'guardian_relationship';
      yield serializers.serialize(
        object.guardianRelationship,
        specifiedType: const FullType(String),
      );
    }
    if (object.bloodGroup != null) {
      yield r'blood_group';
      yield serializers.serialize(
        object.bloodGroup,
        specifiedType: const FullType(
          CreateProvisionedStudentDtoBloodGroupEnum,
        ),
      );
    }
    if (object.genotype != null) {
      yield r'genotype';
      yield serializers.serialize(
        object.genotype,
        specifiedType: const FullType(CreateProvisionedStudentDtoGenotypeEnum),
      );
    }
    if (object.knownAllergies != null) {
      yield r'known_allergies';
      yield serializers.serialize(
        object.knownAllergies,
        specifiedType: const FullType(String),
      );
    }
    if (object.currentMedications != null) {
      yield r'current_medications';
      yield serializers.serialize(
        object.currentMedications,
        specifiedType: const FullType(String),
      );
    }
    if (object.medicalConditions != null) {
      yield r'medical_conditions';
      yield serializers.serialize(
        object.medicalConditions,
        specifiedType: const FullType(String),
      );
    }
    if (object.disabilities != null) {
      yield r'disabilities';
      yield serializers.serialize(
        object.disabilities,
        specifiedType: const FullType(String),
      );
    }
    if (object.insuranceProvider != null) {
      yield r'insurance_provider';
      yield serializers.serialize(
        object.insuranceProvider,
        specifiedType: const FullType(String),
      );
    }
    if (object.insurancePolicyNumber != null) {
      yield r'insurance_policy_number';
      yield serializers.serialize(
        object.insurancePolicyNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.emergencyMedicalContact != null) {
      yield r'emergency_medical_contact';
      yield serializers.serialize(
        object.emergencyMedicalContact,
        specifiedType: const FullType(String),
      );
    }
    if (object.specialDietaryRequirements != null) {
      yield r'special_dietary_requirements';
      yield serializers.serialize(
        object.specialDietaryRequirements,
        specifiedType: const FullType(String),
      );
    }
    if (object.classSectionId != null) {
      yield r'class_section_id';
      yield serializers.serialize(
        object.classSectionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.academicYearId != null) {
      yield r'academic_year_id';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProvisionedStudentDto object, {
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
    required CreateProvisionedStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'middle_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.middleName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'preferred_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.preferredName = valueDes;
          break;
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        case r'date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dateOfBirth = valueDes;
          break;
        case r'gender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProvisionedStudentDtoGenderEnum,
                    ),
                  )
                  as CreateProvisionedStudentDtoGenderEnum;
          result.gender = valueDes;
          break;
        case r'nationality':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nationality = valueDes;
          break;
        case r'national_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nationalId = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'special_needs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.specialNeeds = valueDes;
          break;
        case r'enrollment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrollmentDate = valueDes;
          break;
        case r'guardian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianId = valueDes;
          break;
        case r'guardian_title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianTitle = valueDes;
          break;
        case r'guardian_first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianFirstName = valueDes;
          break;
        case r'guardian_last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianLastName = valueDes;
          break;
        case r'guardian_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianPhone = valueDes;
          break;
        case r'guardian_phone_secondary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianPhoneSecondary = valueDes;
          break;
        case r'guardian_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianEmail = valueDes;
          break;
        case r'guardian_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianAddress = valueDes;
          break;
        case r'guardian_occupation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianOccupation = valueDes;
          break;
        case r'guardian_employer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianEmployer = valueDes;
          break;
        case r'guardian_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianRelationship = valueDes;
          break;
        case r'blood_group':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProvisionedStudentDtoBloodGroupEnum,
                    ),
                  )
                  as CreateProvisionedStudentDtoBloodGroupEnum;
          result.bloodGroup = valueDes;
          break;
        case r'genotype':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateProvisionedStudentDtoGenotypeEnum,
                    ),
                  )
                  as CreateProvisionedStudentDtoGenotypeEnum;
          result.genotype = valueDes;
          break;
        case r'known_allergies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.knownAllergies = valueDes;
          break;
        case r'current_medications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentMedications = valueDes;
          break;
        case r'medical_conditions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.medicalConditions = valueDes;
          break;
        case r'disabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disabilities = valueDes;
          break;
        case r'insurance_provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.insuranceProvider = valueDes;
          break;
        case r'insurance_policy_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.insurancePolicyNumber = valueDes;
          break;
        case r'emergency_medical_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.emergencyMedicalContact = valueDes;
          break;
        case r'special_dietary_requirements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.specialDietaryRequirements = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProvisionedStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProvisionedStudentDtoBuilder();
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

class CreateProvisionedStudentDtoGenderEnum extends EnumClass {
  /// Gender
  @BuiltValueEnumConst(wireName: r'male')
  static const CreateProvisionedStudentDtoGenderEnum male =
      _$createProvisionedStudentDtoGenderEnum_male;

  /// Gender
  @BuiltValueEnumConst(wireName: r'female')
  static const CreateProvisionedStudentDtoGenderEnum female =
      _$createProvisionedStudentDtoGenderEnum_female;

  /// Gender
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateProvisionedStudentDtoGenderEnum other =
      _$createProvisionedStudentDtoGenderEnum_other;

  /// Gender
  @BuiltValueEnumConst(wireName: r'prefer_not_to_say')
  static const CreateProvisionedStudentDtoGenderEnum preferNotToSay =
      _$createProvisionedStudentDtoGenderEnum_preferNotToSay;

  static Serializer<CreateProvisionedStudentDtoGenderEnum> get serializer =>
      _$createProvisionedStudentDtoGenderEnumSerializer;

  const CreateProvisionedStudentDtoGenderEnum._(String name) : super(name);

  static BuiltSet<CreateProvisionedStudentDtoGenderEnum> get values =>
      _$createProvisionedStudentDtoGenderEnumValues;
  static CreateProvisionedStudentDtoGenderEnum valueOf(String name) =>
      _$createProvisionedStudentDtoGenderEnumValueOf(name);
}

class CreateProvisionedStudentDtoBloodGroupEnum extends EnumClass {
  /// Blood group
  @BuiltValueEnumConst(wireName: r'A+')
  static const CreateProvisionedStudentDtoBloodGroupEnum aPlus =
      _$createProvisionedStudentDtoBloodGroupEnum_aPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'A-')
  static const CreateProvisionedStudentDtoBloodGroupEnum A_ =
      _$createProvisionedStudentDtoBloodGroupEnum_A_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'B+')
  static const CreateProvisionedStudentDtoBloodGroupEnum bPlus =
      _$createProvisionedStudentDtoBloodGroupEnum_bPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'B-')
  static const CreateProvisionedStudentDtoBloodGroupEnum B_ =
      _$createProvisionedStudentDtoBloodGroupEnum_B_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'AB+')
  static const CreateProvisionedStudentDtoBloodGroupEnum aBPlus =
      _$createProvisionedStudentDtoBloodGroupEnum_aBPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'AB-')
  static const CreateProvisionedStudentDtoBloodGroupEnum AB_ =
      _$createProvisionedStudentDtoBloodGroupEnum_AB_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'O+')
  static const CreateProvisionedStudentDtoBloodGroupEnum oPlus =
      _$createProvisionedStudentDtoBloodGroupEnum_oPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'O-')
  static const CreateProvisionedStudentDtoBloodGroupEnum O_ =
      _$createProvisionedStudentDtoBloodGroupEnum_O_;

  static Serializer<CreateProvisionedStudentDtoBloodGroupEnum> get serializer =>
      _$createProvisionedStudentDtoBloodGroupEnumSerializer;

  const CreateProvisionedStudentDtoBloodGroupEnum._(String name) : super(name);

  static BuiltSet<CreateProvisionedStudentDtoBloodGroupEnum> get values =>
      _$createProvisionedStudentDtoBloodGroupEnumValues;
  static CreateProvisionedStudentDtoBloodGroupEnum valueOf(String name) =>
      _$createProvisionedStudentDtoBloodGroupEnumValueOf(name);
}

class CreateProvisionedStudentDtoGenotypeEnum extends EnumClass {
  /// Genotype
  @BuiltValueEnumConst(wireName: r'AA')
  static const CreateProvisionedStudentDtoGenotypeEnum AA =
      _$createProvisionedStudentDtoGenotypeEnum_AA;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'AS')
  static const CreateProvisionedStudentDtoGenotypeEnum AS =
      _$createProvisionedStudentDtoGenotypeEnum_AS;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'AC')
  static const CreateProvisionedStudentDtoGenotypeEnum AC =
      _$createProvisionedStudentDtoGenotypeEnum_AC;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'SS')
  static const CreateProvisionedStudentDtoGenotypeEnum SS =
      _$createProvisionedStudentDtoGenotypeEnum_SS;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'SC')
  static const CreateProvisionedStudentDtoGenotypeEnum SC =
      _$createProvisionedStudentDtoGenotypeEnum_SC;

  static Serializer<CreateProvisionedStudentDtoGenotypeEnum> get serializer =>
      _$createProvisionedStudentDtoGenotypeEnumSerializer;

  const CreateProvisionedStudentDtoGenotypeEnum._(String name) : super(name);

  static BuiltSet<CreateProvisionedStudentDtoGenotypeEnum> get values =>
      _$createProvisionedStudentDtoGenotypeEnumValues;
  static CreateProvisionedStudentDtoGenotypeEnum valueOf(String name) =>
      _$createProvisionedStudentDtoGenotypeEnumValueOf(name);
}
