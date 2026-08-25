//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_staff_dto.g.dart';

/// UpdateStaffDto
///
/// Properties:
/// * [designation] - Job designation / title
/// * [employeeType] - Type of employment
/// * [department] - Department name
/// * [gender] - Gender
/// * [nationalId] - National ID number
/// * [phone] - Phone number
/// * [phoneSecondary] - Secondary phone number
/// * [address] - Physical address
/// * [emergencyContactName] - Emergency contact name
/// * [emergencyContactPhone] - Emergency contact phone
/// * [emergencyContactRelationship] - Emergency contact relationship
/// * [dateOfBirth] - Date of birth (ISO 8601)
/// * [hireDate] - Date of hire (ISO 8601)
/// * [probationEndDate] - Probation end date (ISO 8601)
/// * [employmentStatus] - Employment status
/// * [contractEndDate] - Contract end date (ISO 8601)
/// * [resignationDate] - Resignation date (ISO 8601)
/// * [terminationDate] - Termination date (ISO 8601)
/// * [terminationReason] - Termination reason
/// * [tscNumber] - TSC number
/// * [bankName] - Bank name
/// * [bankAccountNumber] - Bank account number
/// * [bankBranch] - Bank branch
/// * [taxPin] - Tax PIN
/// * [nssfNumber] - NSSF number
/// * [nhifNumber] - NHIF number
/// * [salary] - Monthly salary as an exact Decimal(15,2) string
@BuiltValue()
abstract class UpdateStaffDto
    implements Built<UpdateStaffDto, UpdateStaffDtoBuilder> {
  /// Job designation / title
  @BuiltValueField(wireName: r'designation')
  String? get designation;

  /// Type of employment
  @BuiltValueField(wireName: r'employee_type')
  UpdateStaffDtoEmployeeTypeEnum? get employeeType;
  // enum employeeTypeEnum {  full_time,  part_time,  contract,  intern,  consultant,  };

  /// Department name
  @BuiltValueField(wireName: r'department')
  String? get department;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  String? get gender;

  /// National ID number
  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Secondary phone number
  @BuiltValueField(wireName: r'phone_secondary')
  String? get phoneSecondary;

  /// Physical address
  @BuiltValueField(wireName: r'address')
  String? get address;

  /// Emergency contact name
  @BuiltValueField(wireName: r'emergency_contact_name')
  String? get emergencyContactName;

  /// Emergency contact phone
  @BuiltValueField(wireName: r'emergency_contact_phone')
  String? get emergencyContactPhone;

  /// Emergency contact relationship
  @BuiltValueField(wireName: r'emergency_contact_relationship')
  String? get emergencyContactRelationship;

  /// Date of birth (ISO 8601)
  @BuiltValueField(wireName: r'date_of_birth')
  String? get dateOfBirth;

  /// Date of hire (ISO 8601)
  @BuiltValueField(wireName: r'hire_date')
  String? get hireDate;

  /// Probation end date (ISO 8601)
  @BuiltValueField(wireName: r'probation_end_date')
  String? get probationEndDate;

  /// Employment status
  @BuiltValueField(wireName: r'employment_status')
  UpdateStaffDtoEmploymentStatusEnum? get employmentStatus;
  // enum employmentStatusEnum {  active,  on_leave,  suspended,  terminated,  probation,  };

  /// Contract end date (ISO 8601)
  @BuiltValueField(wireName: r'contract_end_date')
  String? get contractEndDate;

  /// Resignation date (ISO 8601)
  @BuiltValueField(wireName: r'resignation_date')
  String? get resignationDate;

  /// Termination date (ISO 8601)
  @BuiltValueField(wireName: r'termination_date')
  String? get terminationDate;

  /// Termination reason
  @BuiltValueField(wireName: r'termination_reason')
  String? get terminationReason;

  /// TSC number
  @BuiltValueField(wireName: r'tsc_number')
  String? get tscNumber;

  /// Bank name
  @BuiltValueField(wireName: r'bank_name')
  String? get bankName;

  /// Bank account number
  @BuiltValueField(wireName: r'bank_account_number')
  String? get bankAccountNumber;

  /// Bank branch
  @BuiltValueField(wireName: r'bank_branch')
  String? get bankBranch;

  /// Tax PIN
  @BuiltValueField(wireName: r'tax_pin')
  String? get taxPin;

  /// NSSF number
  @BuiltValueField(wireName: r'nssf_number')
  String? get nssfNumber;

  /// NHIF number
  @BuiltValueField(wireName: r'nhif_number')
  String? get nhifNumber;

  /// Monthly salary as an exact Decimal(15,2) string
  @BuiltValueField(wireName: r'salary')
  String? get salary;

  UpdateStaffDto._();

  factory UpdateStaffDto([void updates(UpdateStaffDtoBuilder b)]) =
      _$UpdateStaffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateStaffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateStaffDto> get serializer =>
      _$UpdateStaffDtoSerializer();
}

class _$UpdateStaffDtoSerializer
    implements PrimitiveSerializer<UpdateStaffDto> {
  @override
  final Iterable<Type> types = const [UpdateStaffDto, _$UpdateStaffDto];

  @override
  final String wireName = r'UpdateStaffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateStaffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.designation != null) {
      yield r'designation';
      yield serializers.serialize(
        object.designation,
        specifiedType: const FullType(String),
      );
    }
    if (object.employeeType != null) {
      yield r'employee_type';
      yield serializers.serialize(
        object.employeeType,
        specifiedType: const FullType(UpdateStaffDtoEmployeeTypeEnum),
      );
    }
    if (object.department != null) {
      yield r'department';
      yield serializers.serialize(
        object.department,
        specifiedType: const FullType(String),
      );
    }
    if (object.gender != null) {
      yield r'gender';
      yield serializers.serialize(
        object.gender,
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
    if (object.phone != null) {
      yield r'phone';
      yield serializers.serialize(
        object.phone,
        specifiedType: const FullType(String),
      );
    }
    if (object.phoneSecondary != null) {
      yield r'phone_secondary';
      yield serializers.serialize(
        object.phoneSecondary,
        specifiedType: const FullType(String),
      );
    }
    if (object.address != null) {
      yield r'address';
      yield serializers.serialize(
        object.address,
        specifiedType: const FullType(String),
      );
    }
    if (object.emergencyContactName != null) {
      yield r'emergency_contact_name';
      yield serializers.serialize(
        object.emergencyContactName,
        specifiedType: const FullType(String),
      );
    }
    if (object.emergencyContactPhone != null) {
      yield r'emergency_contact_phone';
      yield serializers.serialize(
        object.emergencyContactPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.emergencyContactRelationship != null) {
      yield r'emergency_contact_relationship';
      yield serializers.serialize(
        object.emergencyContactRelationship,
        specifiedType: const FullType(String),
      );
    }
    if (object.dateOfBirth != null) {
      yield r'date_of_birth';
      yield serializers.serialize(
        object.dateOfBirth,
        specifiedType: const FullType(String),
      );
    }
    if (object.hireDate != null) {
      yield r'hire_date';
      yield serializers.serialize(
        object.hireDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.probationEndDate != null) {
      yield r'probation_end_date';
      yield serializers.serialize(
        object.probationEndDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.employmentStatus != null) {
      yield r'employment_status';
      yield serializers.serialize(
        object.employmentStatus,
        specifiedType: const FullType(UpdateStaffDtoEmploymentStatusEnum),
      );
    }
    if (object.contractEndDate != null) {
      yield r'contract_end_date';
      yield serializers.serialize(
        object.contractEndDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.resignationDate != null) {
      yield r'resignation_date';
      yield serializers.serialize(
        object.resignationDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.terminationDate != null) {
      yield r'termination_date';
      yield serializers.serialize(
        object.terminationDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.terminationReason != null) {
      yield r'termination_reason';
      yield serializers.serialize(
        object.terminationReason,
        specifiedType: const FullType(String),
      );
    }
    if (object.tscNumber != null) {
      yield r'tsc_number';
      yield serializers.serialize(
        object.tscNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.bankName != null) {
      yield r'bank_name';
      yield serializers.serialize(
        object.bankName,
        specifiedType: const FullType(String),
      );
    }
    if (object.bankAccountNumber != null) {
      yield r'bank_account_number';
      yield serializers.serialize(
        object.bankAccountNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.bankBranch != null) {
      yield r'bank_branch';
      yield serializers.serialize(
        object.bankBranch,
        specifiedType: const FullType(String),
      );
    }
    if (object.taxPin != null) {
      yield r'tax_pin';
      yield serializers.serialize(
        object.taxPin,
        specifiedType: const FullType(String),
      );
    }
    if (object.nssfNumber != null) {
      yield r'nssf_number';
      yield serializers.serialize(
        object.nssfNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.nhifNumber != null) {
      yield r'nhif_number';
      yield serializers.serialize(
        object.nhifNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.salary != null) {
      yield r'salary';
      yield serializers.serialize(
        object.salary,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateStaffDto object, {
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
    required UpdateStaffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'designation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.designation = valueDes;
          break;
        case r'employee_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateStaffDtoEmployeeTypeEnum,
                    ),
                  )
                  as UpdateStaffDtoEmployeeTypeEnum;
          result.employeeType = valueDes;
          break;
        case r'department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.department = valueDes;
          break;
        case r'gender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gender = valueDes;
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
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
          break;
        case r'phone_secondary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phoneSecondary = valueDes;
          break;
        case r'address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.address = valueDes;
          break;
        case r'emergency_contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.emergencyContactName = valueDes;
          break;
        case r'emergency_contact_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.emergencyContactPhone = valueDes;
          break;
        case r'emergency_contact_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.emergencyContactRelationship = valueDes;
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
        case r'hire_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hireDate = valueDes;
          break;
        case r'probation_end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.probationEndDate = valueDes;
          break;
        case r'employment_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateStaffDtoEmploymentStatusEnum,
                    ),
                  )
                  as UpdateStaffDtoEmploymentStatusEnum;
          result.employmentStatus = valueDes;
          break;
        case r'contract_end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contractEndDate = valueDes;
          break;
        case r'resignation_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resignationDate = valueDes;
          break;
        case r'termination_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.terminationDate = valueDes;
          break;
        case r'termination_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.terminationReason = valueDes;
          break;
        case r'tsc_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tscNumber = valueDes;
          break;
        case r'bank_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bankName = valueDes;
          break;
        case r'bank_account_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bankAccountNumber = valueDes;
          break;
        case r'bank_branch':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bankBranch = valueDes;
          break;
        case r'tax_pin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.taxPin = valueDes;
          break;
        case r'nssf_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nssfNumber = valueDes;
          break;
        case r'nhif_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nhifNumber = valueDes;
          break;
        case r'salary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.salary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateStaffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateStaffDtoBuilder();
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

class UpdateStaffDtoEmployeeTypeEnum extends EnumClass {
  /// Type of employment
  @BuiltValueEnumConst(wireName: r'full_time')
  static const UpdateStaffDtoEmployeeTypeEnum fullTime =
      _$updateStaffDtoEmployeeTypeEnum_fullTime;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'part_time')
  static const UpdateStaffDtoEmployeeTypeEnum partTime =
      _$updateStaffDtoEmployeeTypeEnum_partTime;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'contract')
  static const UpdateStaffDtoEmployeeTypeEnum contract =
      _$updateStaffDtoEmployeeTypeEnum_contract;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'intern')
  static const UpdateStaffDtoEmployeeTypeEnum intern =
      _$updateStaffDtoEmployeeTypeEnum_intern;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'consultant')
  static const UpdateStaffDtoEmployeeTypeEnum consultant =
      _$updateStaffDtoEmployeeTypeEnum_consultant;

  static Serializer<UpdateStaffDtoEmployeeTypeEnum> get serializer =>
      _$updateStaffDtoEmployeeTypeEnumSerializer;

  const UpdateStaffDtoEmployeeTypeEnum._(String name) : super(name);

  static BuiltSet<UpdateStaffDtoEmployeeTypeEnum> get values =>
      _$updateStaffDtoEmployeeTypeEnumValues;
  static UpdateStaffDtoEmployeeTypeEnum valueOf(String name) =>
      _$updateStaffDtoEmployeeTypeEnumValueOf(name);
}

class UpdateStaffDtoEmploymentStatusEnum extends EnumClass {
  /// Employment status
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateStaffDtoEmploymentStatusEnum active =
      _$updateStaffDtoEmploymentStatusEnum_active;

  /// Employment status
  @BuiltValueEnumConst(wireName: r'on_leave')
  static const UpdateStaffDtoEmploymentStatusEnum onLeave =
      _$updateStaffDtoEmploymentStatusEnum_onLeave;

  /// Employment status
  @BuiltValueEnumConst(wireName: r'suspended')
  static const UpdateStaffDtoEmploymentStatusEnum suspended =
      _$updateStaffDtoEmploymentStatusEnum_suspended;

  /// Employment status
  @BuiltValueEnumConst(wireName: r'terminated')
  static const UpdateStaffDtoEmploymentStatusEnum terminated =
      _$updateStaffDtoEmploymentStatusEnum_terminated;

  /// Employment status
  @BuiltValueEnumConst(wireName: r'probation')
  static const UpdateStaffDtoEmploymentStatusEnum probation =
      _$updateStaffDtoEmploymentStatusEnum_probation;

  static Serializer<UpdateStaffDtoEmploymentStatusEnum> get serializer =>
      _$updateStaffDtoEmploymentStatusEnumSerializer;

  const UpdateStaffDtoEmploymentStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateStaffDtoEmploymentStatusEnum> get values =>
      _$updateStaffDtoEmploymentStatusEnumValues;
  static UpdateStaffDtoEmploymentStatusEnum valueOf(String name) =>
      _$updateStaffDtoEmploymentStatusEnumValueOf(name);
}
