//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/immunization_record.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_medical_record_dto.g.dart';

/// UpdateMedicalRecordDto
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
abstract class UpdateMedicalRecordDto
    implements Built<UpdateMedicalRecordDto, UpdateMedicalRecordDtoBuilder> {
  /// Tenant UUID (server-injected; do not send)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Blood group
  @BuiltValueField(wireName: r'blood_group')
  UpdateMedicalRecordDtoBloodGroupEnum? get bloodGroup;
  // enum bloodGroupEnum {  A+,  A-,  B+,  B-,  AB+,  AB-,  O+,  O-,  };

  /// Genotype
  @BuiltValueField(wireName: r'genotype')
  UpdateMedicalRecordDtoGenotypeEnum? get genotype;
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

  UpdateMedicalRecordDto._();

  factory UpdateMedicalRecordDto([
    void updates(UpdateMedicalRecordDtoBuilder b),
  ]) = _$UpdateMedicalRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateMedicalRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateMedicalRecordDto> get serializer =>
      _$UpdateMedicalRecordDtoSerializer();
}

class _$UpdateMedicalRecordDtoSerializer
    implements PrimitiveSerializer<UpdateMedicalRecordDto> {
  @override
  final Iterable<Type> types = const [
    UpdateMedicalRecordDto,
    _$UpdateMedicalRecordDto,
  ];

  @override
  final String wireName = r'UpdateMedicalRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateMedicalRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.bloodGroup != null) {
      yield r'blood_group';
      yield serializers.serialize(
        object.bloodGroup,
        specifiedType: const FullType(UpdateMedicalRecordDtoBloodGroupEnum),
      );
    }
    if (object.genotype != null) {
      yield r'genotype';
      yield serializers.serialize(
        object.genotype,
        specifiedType: const FullType(UpdateMedicalRecordDtoGenotypeEnum),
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
    UpdateMedicalRecordDto object, {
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
    required UpdateMedicalRecordDtoBuilder result,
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
                      UpdateMedicalRecordDtoBloodGroupEnum,
                    ),
                  )
                  as UpdateMedicalRecordDtoBloodGroupEnum;
          result.bloodGroup = valueDes;
          break;
        case r'genotype':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateMedicalRecordDtoGenotypeEnum,
                    ),
                  )
                  as UpdateMedicalRecordDtoGenotypeEnum;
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
  UpdateMedicalRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateMedicalRecordDtoBuilder();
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

class UpdateMedicalRecordDtoBloodGroupEnum extends EnumClass {
  /// Blood group
  @BuiltValueEnumConst(wireName: r'A+')
  static const UpdateMedicalRecordDtoBloodGroupEnum aPlus =
      _$updateMedicalRecordDtoBloodGroupEnum_aPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'A-')
  static const UpdateMedicalRecordDtoBloodGroupEnum A_ =
      _$updateMedicalRecordDtoBloodGroupEnum_A_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'B+')
  static const UpdateMedicalRecordDtoBloodGroupEnum bPlus =
      _$updateMedicalRecordDtoBloodGroupEnum_bPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'B-')
  static const UpdateMedicalRecordDtoBloodGroupEnum B_ =
      _$updateMedicalRecordDtoBloodGroupEnum_B_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'AB+')
  static const UpdateMedicalRecordDtoBloodGroupEnum aBPlus =
      _$updateMedicalRecordDtoBloodGroupEnum_aBPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'AB-')
  static const UpdateMedicalRecordDtoBloodGroupEnum AB_ =
      _$updateMedicalRecordDtoBloodGroupEnum_AB_;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'O+')
  static const UpdateMedicalRecordDtoBloodGroupEnum oPlus =
      _$updateMedicalRecordDtoBloodGroupEnum_oPlus;

  /// Blood group
  @BuiltValueEnumConst(wireName: r'O-')
  static const UpdateMedicalRecordDtoBloodGroupEnum O_ =
      _$updateMedicalRecordDtoBloodGroupEnum_O_;

  static Serializer<UpdateMedicalRecordDtoBloodGroupEnum> get serializer =>
      _$updateMedicalRecordDtoBloodGroupEnumSerializer;

  const UpdateMedicalRecordDtoBloodGroupEnum._(String name) : super(name);

  static BuiltSet<UpdateMedicalRecordDtoBloodGroupEnum> get values =>
      _$updateMedicalRecordDtoBloodGroupEnumValues;
  static UpdateMedicalRecordDtoBloodGroupEnum valueOf(String name) =>
      _$updateMedicalRecordDtoBloodGroupEnumValueOf(name);
}

class UpdateMedicalRecordDtoGenotypeEnum extends EnumClass {
  /// Genotype
  @BuiltValueEnumConst(wireName: r'AA')
  static const UpdateMedicalRecordDtoGenotypeEnum AA =
      _$updateMedicalRecordDtoGenotypeEnum_AA;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'AS')
  static const UpdateMedicalRecordDtoGenotypeEnum AS =
      _$updateMedicalRecordDtoGenotypeEnum_AS;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'AC')
  static const UpdateMedicalRecordDtoGenotypeEnum AC =
      _$updateMedicalRecordDtoGenotypeEnum_AC;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'SS')
  static const UpdateMedicalRecordDtoGenotypeEnum SS =
      _$updateMedicalRecordDtoGenotypeEnum_SS;

  /// Genotype
  @BuiltValueEnumConst(wireName: r'SC')
  static const UpdateMedicalRecordDtoGenotypeEnum SC =
      _$updateMedicalRecordDtoGenotypeEnum_SC;

  static Serializer<UpdateMedicalRecordDtoGenotypeEnum> get serializer =>
      _$updateMedicalRecordDtoGenotypeEnumSerializer;

  const UpdateMedicalRecordDtoGenotypeEnum._(String name) : super(name);

  static BuiltSet<UpdateMedicalRecordDtoGenotypeEnum> get values =>
      _$updateMedicalRecordDtoGenotypeEnumValues;
  static UpdateMedicalRecordDtoGenotypeEnum valueOf(String name) =>
      _$updateMedicalRecordDtoGenotypeEnumValueOf(name);
}
