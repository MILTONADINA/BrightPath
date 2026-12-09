//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_hire_record_response_dto_qualifications.dart';
import 'package:brightpath_api/src/model/employment_relationships_staff_hire_access_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_hire_record_response_dto.g.dart';

/// StaffHireRecordResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [userId]
/// * [staffNumber]
/// * [employeeType]
/// * [designation]
/// * [department]
/// * [dateOfBirth]
/// * [gender]
/// * [nationalId]
/// * [phone]
/// * [phoneSecondary]
/// * [address]
/// * [emergencyContactName]
/// * [emergencyContactPhone]
/// * [emergencyContactRelationship]
/// * [hireDate]
/// * [probationEndDate]
/// * [employmentStatus]
/// * [contractEndDate]
/// * [resignationDate]
/// * [terminationDate]
/// * [terminationReason]
/// * [qualifications]
/// * [tscNumber]
/// * [bankName]
/// * [bankAccountNumber]
/// * [bankBranch]
/// * [taxPin]
/// * [nssfNumber]
/// * [nhifNumber]
/// * [salary] - Exact decimal string
/// * [createdAt]
/// * [updatedAt]
/// * [deletedAt]
/// * [profileId]
/// * [access]
@BuiltValue()
abstract class StaffHireRecordResponseDto
    implements
        Built<StaffHireRecordResponseDto, StaffHireRecordResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'staff_number')
  String get staffNumber;

  @BuiltValueField(wireName: r'employee_type')
  String get employeeType;

  @BuiltValueField(wireName: r'designation')
  String get designation;

  @BuiltValueField(wireName: r'department')
  String? get department;

  @BuiltValueField(wireName: r'date_of_birth')
  DateTime? get dateOfBirth;

  @BuiltValueField(wireName: r'gender')
  String get gender;

  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  @BuiltValueField(wireName: r'phone')
  String get phone;

  @BuiltValueField(wireName: r'phone_secondary')
  String? get phoneSecondary;

  @BuiltValueField(wireName: r'address')
  String? get address;

  @BuiltValueField(wireName: r'emergency_contact_name')
  String? get emergencyContactName;

  @BuiltValueField(wireName: r'emergency_contact_phone')
  String? get emergencyContactPhone;

  @BuiltValueField(wireName: r'emergency_contact_relationship')
  String? get emergencyContactRelationship;

  @BuiltValueField(wireName: r'hire_date')
  DateTime get hireDate;

  @BuiltValueField(wireName: r'probation_end_date')
  DateTime? get probationEndDate;

  @BuiltValueField(wireName: r'employment_status')
  String get employmentStatus;

  @BuiltValueField(wireName: r'contract_end_date')
  DateTime? get contractEndDate;

  @BuiltValueField(wireName: r'resignation_date')
  DateTime? get resignationDate;

  @BuiltValueField(wireName: r'termination_date')
  DateTime? get terminationDate;

  @BuiltValueField(wireName: r'termination_reason')
  String? get terminationReason;

  @BuiltValueField(wireName: r'qualifications')
  StaffHireRecordResponseDtoQualifications? get qualifications;

  @BuiltValueField(wireName: r'tsc_number')
  String? get tscNumber;

  @BuiltValueField(wireName: r'bank_name')
  String? get bankName;

  @BuiltValueField(wireName: r'bank_account_number')
  String? get bankAccountNumber;

  @BuiltValueField(wireName: r'bank_branch')
  String? get bankBranch;

  @BuiltValueField(wireName: r'tax_pin')
  String? get taxPin;

  @BuiltValueField(wireName: r'nssf_number')
  String? get nssfNumber;

  @BuiltValueField(wireName: r'nhif_number')
  String? get nhifNumber;

  /// Exact decimal string
  @BuiltValueField(wireName: r'salary')
  String? get salary;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'profile_id')
  String? get profileId;

  @BuiltValueField(wireName: r'access')
  EmploymentRelationshipsStaffHireAccessDto get access;

  StaffHireRecordResponseDto._();

  factory StaffHireRecordResponseDto([
    void updates(StaffHireRecordResponseDtoBuilder b),
  ]) = _$StaffHireRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffHireRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffHireRecordResponseDto> get serializer =>
      _$StaffHireRecordResponseDtoSerializer();
}

class _$StaffHireRecordResponseDtoSerializer
    implements PrimitiveSerializer<StaffHireRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffHireRecordResponseDto,
    _$StaffHireRecordResponseDto,
  ];

  @override
  final String wireName = r'StaffHireRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffHireRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'staff_number';
    yield serializers.serialize(
      object.staffNumber,
      specifiedType: const FullType(String),
    );
    yield r'employee_type';
    yield serializers.serialize(
      object.employeeType,
      specifiedType: const FullType(String),
    );
    yield r'designation';
    yield serializers.serialize(
      object.designation,
      specifiedType: const FullType(String),
    );
    yield r'department';
    yield object.department == null
        ? null
        : serializers.serialize(
            object.department,
            specifiedType: const FullType.nullable(String),
          );
    yield r'date_of_birth';
    yield object.dateOfBirth == null
        ? null
        : serializers.serialize(
            object.dateOfBirth,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'gender';
    yield serializers.serialize(
      object.gender,
      specifiedType: const FullType(String),
    );
    yield r'national_id';
    yield object.nationalId == null
        ? null
        : serializers.serialize(
            object.nationalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
    yield r'phone_secondary';
    yield object.phoneSecondary == null
        ? null
        : serializers.serialize(
            object.phoneSecondary,
            specifiedType: const FullType.nullable(String),
          );
    yield r'address';
    yield object.address == null
        ? null
        : serializers.serialize(
            object.address,
            specifiedType: const FullType.nullable(String),
          );
    yield r'emergency_contact_name';
    yield object.emergencyContactName == null
        ? null
        : serializers.serialize(
            object.emergencyContactName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'emergency_contact_phone';
    yield object.emergencyContactPhone == null
        ? null
        : serializers.serialize(
            object.emergencyContactPhone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'emergency_contact_relationship';
    yield object.emergencyContactRelationship == null
        ? null
        : serializers.serialize(
            object.emergencyContactRelationship,
            specifiedType: const FullType.nullable(String),
          );
    yield r'hire_date';
    yield serializers.serialize(
      object.hireDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'probation_end_date';
    yield object.probationEndDate == null
        ? null
        : serializers.serialize(
            object.probationEndDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'employment_status';
    yield serializers.serialize(
      object.employmentStatus,
      specifiedType: const FullType(String),
    );
    yield r'contract_end_date';
    yield object.contractEndDate == null
        ? null
        : serializers.serialize(
            object.contractEndDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'resignation_date';
    yield object.resignationDate == null
        ? null
        : serializers.serialize(
            object.resignationDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'termination_date';
    yield object.terminationDate == null
        ? null
        : serializers.serialize(
            object.terminationDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'termination_reason';
    yield object.terminationReason == null
        ? null
        : serializers.serialize(
            object.terminationReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'qualifications';
    yield object.qualifications == null
        ? null
        : serializers.serialize(
            object.qualifications,
            specifiedType: const FullType.nullable(
              StaffHireRecordResponseDtoQualifications,
            ),
          );
    yield r'tsc_number';
    yield object.tscNumber == null
        ? null
        : serializers.serialize(
            object.tscNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'bank_name';
    yield object.bankName == null
        ? null
        : serializers.serialize(
            object.bankName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'bank_account_number';
    yield object.bankAccountNumber == null
        ? null
        : serializers.serialize(
            object.bankAccountNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'bank_branch';
    yield object.bankBranch == null
        ? null
        : serializers.serialize(
            object.bankBranch,
            specifiedType: const FullType.nullable(String),
          );
    yield r'tax_pin';
    yield object.taxPin == null
        ? null
        : serializers.serialize(
            object.taxPin,
            specifiedType: const FullType.nullable(String),
          );
    yield r'nssf_number';
    yield object.nssfNumber == null
        ? null
        : serializers.serialize(
            object.nssfNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'nhif_number';
    yield object.nhifNumber == null
        ? null
        : serializers.serialize(
            object.nhifNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'salary';
    yield object.salary == null
        ? null
        : serializers.serialize(
            object.salary,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'profile_id';
    yield object.profileId == null
        ? null
        : serializers.serialize(
            object.profileId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'access';
    yield serializers.serialize(
      object.access,
      specifiedType: const FullType(EmploymentRelationshipsStaffHireAccessDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffHireRecordResponseDto object, {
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
    required StaffHireRecordResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'staff_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffNumber = valueDes;
          break;
        case r'employee_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeType = valueDes;
          break;
        case r'designation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.designation = valueDes;
          break;
        case r'department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.department = valueDes;
          break;
        case r'date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dateOfBirth = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.phoneSecondary = valueDes;
          break;
        case r'address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.address = valueDes;
          break;
        case r'emergency_contact_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.emergencyContactName = valueDes;
          break;
        case r'emergency_contact_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.emergencyContactPhone = valueDes;
          break;
        case r'emergency_contact_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.emergencyContactRelationship = valueDes;
          break;
        case r'hire_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.hireDate = valueDes;
          break;
        case r'probation_end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.probationEndDate = valueDes;
          break;
        case r'employment_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employmentStatus = valueDes;
          break;
        case r'contract_end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.contractEndDate = valueDes;
          break;
        case r'resignation_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.resignationDate = valueDes;
          break;
        case r'termination_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.terminationDate = valueDes;
          break;
        case r'termination_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.terminationReason = valueDes;
          break;
        case r'qualifications':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffHireRecordResponseDtoQualifications,
                    ),
                  )
                  as StaffHireRecordResponseDtoQualifications?;
          if (valueDes == null) continue;
          result.qualifications.replace(valueDes);
          break;
        case r'tsc_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tscNumber = valueDes;
          break;
        case r'bank_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bankName = valueDes;
          break;
        case r'bank_account_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bankAccountNumber = valueDes;
          break;
        case r'bank_branch':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bankBranch = valueDes;
          break;
        case r'tax_pin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.taxPin = valueDes;
          break;
        case r'nssf_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nssfNumber = valueDes;
          break;
        case r'nhif_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nhifNumber = valueDes;
          break;
        case r'salary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.salary = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'deleted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.profileId = valueDes;
          break;
        case r'access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentRelationshipsStaffHireAccessDto,
                    ),
                  )
                  as EmploymentRelationshipsStaffHireAccessDto;
          result.access.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffHireRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffHireRecordResponseDtoBuilder();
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
