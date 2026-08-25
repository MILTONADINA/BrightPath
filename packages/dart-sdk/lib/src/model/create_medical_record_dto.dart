//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/immunization_record.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_medical_record_dto.g.dart';

/// CreateMedicalRecordDto
///
/// Properties:
/// * [tenantId] - Tenant UUID (server-injected; do not send)
/// * [studentId] - Student UUID
/// * [bloodGroup] - Blood group
/// * [genotype] - Genotype
/// * [knownAllergies] - Known allergies
/// * [currentMedications] - Current medications
/// * [medicalConditions] - Medical conditions
/// * [disabilities] - Disabilities
/// * [immunizationStatus] - Immunization records
/// * [insuranceProvider] - Insurance provider name
/// * [insurancePolicyNumber] - Insurance policy number
/// * [emergencyMedicalContact] - Emergency medical contact
/// * [specialDietaryRequirements] - Special dietary requirements
@BuiltValue()
abstract class CreateMedicalRecordDto
    implements Built<CreateMedicalRecordDto, CreateMedicalRecordDtoBuilder> {
  /// Tenant UUID (server-injected; do not send)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Blood group
  @BuiltValueField(wireName: r'blood_group')
  CreateMedicalRecordDtoBloodGroupEnum? get bloodGroup;
  // enum bloodGroupEnum {  A+,  A-,  B+,  B-,  AB+,  AB-,  O+,  O-,  };

  /// Genotype
  @BuiltValueField(wireName: r'genotype')
  CreateMedicalRecordDtoGenotypeEnum? get genotype;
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

  /// Immunization records
  @BuiltValueField(wireName: r'immunization_status')
  BuiltList<ImmunizationRecord>? get immunizationStatus;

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

  CreateMedicalRecordDto._();

  factory CreateMedicalRecordDto([
    void updates(CreateMedicalRecordDtoBuilder b),
  ]) = _$CreateMedicalRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMedicalRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMedicalRecordDto> get serializer =>
      _$CreateMedicalRecordDtoSerializer();
}

class _$CreateMedicalRecordDtoSerializer
    implements PrimitiveSerializer<CreateMedicalRecordDto> {
  @override
  final Iterable<Type> types = const [
    CreateMedicalRecordDto,
    _$CreateMedicalRecordDto,
  ];

  @override
  final String wireName = r'CreateMedicalRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMedicalRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.bloodGroup != null) {
      yield r'blood_group';
      yield serializers.serialize(
        object.bloodGroup,
        specifiedType: const FullType(CreateMedicalRecordDtoBloodGroupEnum),
      );
    }
    if (object.genotype != null) {
      yield r'genotype';
      yield serializers.serialize(
        object.genotype,
        specifiedType: const FullType(CreateMedicalRecordDtoGenotypeEnum),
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
    if (object.immunizationStatus != null) {
      yield r'immunization_status';
      yield serializers.serialize(
        object.immunizationStatus,
        specifiedType: const FullType(BuiltList, [
          FullType(ImmunizationRecord),
        ]),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMedicalRecordDto object, {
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
    required CreateMedicalRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'blood_group':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMedicalRecordDtoBloodGroupEnum,
                    ),
                  )
                  as CreateMedicalRecordDtoBloodGroupEnum;
          result.bloodGroup = valueDes;
          break;
        case r'genotype':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMedicalRecordDtoGenotypeEnum,
                    ),
                  )
                  as CreateMedicalRecordDtoGenotypeEnum;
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
        case r'immunization_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ImmunizationRecord),
                    ]),
                  )
                  as BuiltList<ImmunizationRecord>;
          result.immunizationStatus.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMedicalRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMedicalRecordDtoBuilder();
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

class CreateMedicalRecordDtoBloodGroupEnum extends EnumClass {
  /// Blood group
  @BuiltValueEnumConst(wireName: r'A+')
  static const CreateMedicalRecordDtoBloodGroupEnum aPlus =
      _$createMedicalRecordDtoBloodGroupEnum_aPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'A-')
  static const CreateMedicalRecordDtoBloodGroupEnum A_ =
      _$createMedicalRecordDtoBloodGroupEnum_A_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'B+')
  static const CreateMedicalRecordDtoBloodGroupEnum bPlus =
      _$createMedicalRecordDtoBloodGroupEnum_bPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'B-')
  static const CreateMedicalRecordDtoBloodGroupEnum B_ =
      _$createMedicalRecordDtoBloodGroupEnum_B_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'AB+')
  static const CreateMedicalRecordDtoBloodGroupEnum aBPlus =
      _$createMedicalRecordDtoBloodGroupEnum_aBPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'AB-')
  static const CreateMedicalRecordDtoBloodGroupEnum AB_ =
      _$createMedicalRecordDtoBloodGroupEnum_AB_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'O+')
  static const CreateMedicalRecordDtoBloodGroupEnum oPlus =
      _$createMedicalRecordDtoBloodGroupEnum_oPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'O-')
  static const CreateMedicalRecordDtoBloodGroupEnum O_ =
      _$createMedicalRecordDtoBloodGroupEnum_O_;

  static Serializer<CreateMedicalRecordDtoBloodGroupEnum> get serializer =>
      _$createMedicalRecordDtoBloodGroupEnumSerializer;

  const CreateMedicalRecordDtoBloodGroupEnum._(String name) : super(name);

  static BuiltSet<CreateMedicalRecordDtoBloodGroupEnum> get values =>
      _$createMedicalRecordDtoBloodGroupEnumValues;
  static CreateMedicalRecordDtoBloodGroupEnum valueOf(String name) =>
      _$createMedicalRecordDtoBloodGroupEnumValueOf(name);
}

class CreateMedicalRecordDtoGenotypeEnum extends EnumClass {
  /// Genotype
  @BuiltValueEnumConst(wireName: r'AA')
  static const CreateMedicalRecordDtoGenotypeEnum AA =
      _$createMedicalRecordDtoGenotypeEnum_AA;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'AS')
  static const CreateMedicalRecordDtoGenotypeEnum AS =
      _$createMedicalRecordDtoGenotypeEnum_AS;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'AC')
  static const CreateMedicalRecordDtoGenotypeEnum AC =
      _$createMedicalRecordDtoGenotypeEnum_AC;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'SS')
  static const CreateMedicalRecordDtoGenotypeEnum SS =
      _$createMedicalRecordDtoGenotypeEnum_SS;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'SC')
  static const CreateMedicalRecordDtoGenotypeEnum SC =
      _$createMedicalRecordDtoGenotypeEnum_SC;

  static Serializer<CreateMedicalRecordDtoGenotypeEnum> get serializer =>
      _$createMedicalRecordDtoGenotypeEnumSerializer;

  const CreateMedicalRecordDtoGenotypeEnum._(String name) : super(name);

  static BuiltSet<CreateMedicalRecordDtoGenotypeEnum> get values =>
      _$createMedicalRecordDtoGenotypeEnumValues;
  static CreateMedicalRecordDtoGenotypeEnum valueOf(String name) =>
      _$createMedicalRecordDtoGenotypeEnumValueOf(name);
}
