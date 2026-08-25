//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_staff_dto.g.dart';

/// CreateStaffDto
///
/// Properties:
/// * [fullName] - Full name of the staff member
/// * [email] - Email address
/// * [role] - Canonical application role granted to the staff member
/// * [organizationId] - Organization receiving the staff member; defaults to the creator profile organization
/// * [phone] - Phone number
/// * [staffNumber] - Staff number / employee ID
/// * [departmentId] - UUID of the department
/// * [department] - Department name supplied by CSV import workflows
/// * [hireDate] - Date of hire (ISO 8601)
/// * [designation] - Job designation / title
/// * [employeeType] - Type of employment
/// * [dateOfBirth] - Date of birth (ISO 8601)
/// * [gender] - Gender
@BuiltValue()
abstract class CreateStaffDto
    implements Built<CreateStaffDto, CreateStaffDtoBuilder> {
  /// Full name of the staff member
  @BuiltValueField(wireName: r'fullName')
  String get fullName;

  /// Email address
  @BuiltValueField(wireName: r'email')
  String get email;

  /// Canonical application role granted to the staff member
  @BuiltValueField(wireName: r'role')
  CreateStaffDtoRoleEnum get role;
  // enum roleEnum {  principal,  deputy_principal,  deputy_academics,  director_of_studies,  senior_master,  vice_chancellor,  deputy_vice_chancellor,  registrar,  university_bursar,  dean,  associate_dean,  tvet_principal,  tvet_deputy,  tvet_registrar,  hod,  hod_tvet,  department_chair,  program_coordinator,  games_master,  discipline_master,  industrial_liaison,  attachment_coordinator,  admin,  school_admin,  bursar,  finance,  exam_officer,  class_teacher,  teacher,  professor,  associate_professor,  senior_lecturer,  lecturer,  assistant_lecturer,  tutorial_assistant,  academic_advisor,  research_assistant,  chief_instructor,  instructor,  workshop_supervisor,  technician,  librarian,  lab_technician,  nurse,  counselor,  matron,  patron,  warden,  security,  driver,  store_keeper,  transport_officer,  maintenance_officer,  cook,  cleaner,  };

  /// Organization receiving the staff member; defaults to the creator profile organization
  @BuiltValueField(wireName: r'organizationId')
  String? get organizationId;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Staff number / employee ID
  @BuiltValueField(wireName: r'staffNumber')
  String? get staffNumber;

  /// UUID of the department
  @BuiltValueField(wireName: r'departmentId')
  String? get departmentId;

  /// Department name supplied by CSV import workflows
  @BuiltValueField(wireName: r'department')
  String? get department;

  /// Date of hire (ISO 8601)
  @BuiltValueField(wireName: r'hireDate')
  String get hireDate;

  /// Job designation / title
  @BuiltValueField(wireName: r'designation')
  String? get designation;

  /// Type of employment
  @BuiltValueField(wireName: r'employeeType')
  CreateStaffDtoEmployeeTypeEnum? get employeeType;
  // enum employeeTypeEnum {  full_time,  part_time,  contract,  intern,  consultant,  };

  /// Date of birth (ISO 8601)
  @BuiltValueField(wireName: r'dateOfBirth')
  String? get dateOfBirth;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  String? get gender;

  CreateStaffDto._();

  factory CreateStaffDto([void updates(CreateStaffDtoBuilder b)]) =
      _$CreateStaffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateStaffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateStaffDto> get serializer =>
      _$CreateStaffDtoSerializer();
}

class _$CreateStaffDtoSerializer
    implements PrimitiveSerializer<CreateStaffDto> {
  @override
  final Iterable<Type> types = const [CreateStaffDto, _$CreateStaffDto];

  @override
  final String wireName = r'CreateStaffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateStaffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fullName';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(CreateStaffDtoRoleEnum),
    );
    if (object.organizationId != null) {
      yield r'organizationId';
      yield serializers.serialize(
        object.organizationId,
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
    if (object.staffNumber != null) {
      yield r'staffNumber';
      yield serializers.serialize(
        object.staffNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.departmentId != null) {
      yield r'departmentId';
      yield serializers.serialize(
        object.departmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.department != null) {
      yield r'department';
      yield serializers.serialize(
        object.department,
        specifiedType: const FullType(String),
      );
    }
    yield r'hireDate';
    yield serializers.serialize(
      object.hireDate,
      specifiedType: const FullType(String),
    );
    if (object.designation != null) {
      yield r'designation';
      yield serializers.serialize(
        object.designation,
        specifiedType: const FullType(String),
      );
    }
    if (object.employeeType != null) {
      yield r'employeeType';
      yield serializers.serialize(
        object.employeeType,
        specifiedType: const FullType(CreateStaffDtoEmployeeTypeEnum),
      );
    }
    if (object.dateOfBirth != null) {
      yield r'dateOfBirth';
      yield serializers.serialize(
        object.dateOfBirth,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateStaffDto object, {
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
    required CreateStaffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fullName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fullName = valueDes;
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
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateStaffDtoRoleEnum),
                  )
                  as CreateStaffDtoRoleEnum;
          result.role = valueDes;
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'staffNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffNumber = valueDes;
          break;
        case r'departmentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentId = valueDes;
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
        case r'hireDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hireDate = valueDes;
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
        case r'employeeType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateStaffDtoEmployeeTypeEnum,
                    ),
                  )
                  as CreateStaffDtoEmployeeTypeEnum;
          result.employeeType = valueDes;
          break;
        case r'dateOfBirth':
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  CreateStaffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateStaffDtoBuilder();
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

class CreateStaffDtoRoleEnum extends EnumClass {
  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'principal')
  static const CreateStaffDtoRoleEnum principal =
      _$createStaffDtoRoleEnum_principal;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'deputy_principal')
  static const CreateStaffDtoRoleEnum deputyPrincipal =
      _$createStaffDtoRoleEnum_deputyPrincipal;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'deputy_academics')
  static const CreateStaffDtoRoleEnum deputyAcademics =
      _$createStaffDtoRoleEnum_deputyAcademics;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'director_of_studies')
  static const CreateStaffDtoRoleEnum directorOfStudies =
      _$createStaffDtoRoleEnum_directorOfStudies;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'senior_master')
  static const CreateStaffDtoRoleEnum seniorMaster =
      _$createStaffDtoRoleEnum_seniorMaster;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'vice_chancellor')
  static const CreateStaffDtoRoleEnum viceChancellor =
      _$createStaffDtoRoleEnum_viceChancellor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'deputy_vice_chancellor')
  static const CreateStaffDtoRoleEnum deputyViceChancellor =
      _$createStaffDtoRoleEnum_deputyViceChancellor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'registrar')
  static const CreateStaffDtoRoleEnum registrar =
      _$createStaffDtoRoleEnum_registrar;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'university_bursar')
  static const CreateStaffDtoRoleEnum universityBursar =
      _$createStaffDtoRoleEnum_universityBursar;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'dean')
  static const CreateStaffDtoRoleEnum dean = _$createStaffDtoRoleEnum_dean;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'associate_dean')
  static const CreateStaffDtoRoleEnum associateDean =
      _$createStaffDtoRoleEnum_associateDean;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'tvet_principal')
  static const CreateStaffDtoRoleEnum tvetPrincipal =
      _$createStaffDtoRoleEnum_tvetPrincipal;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'tvet_deputy')
  static const CreateStaffDtoRoleEnum tvetDeputy =
      _$createStaffDtoRoleEnum_tvetDeputy;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'tvet_registrar')
  static const CreateStaffDtoRoleEnum tvetRegistrar =
      _$createStaffDtoRoleEnum_tvetRegistrar;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'hod')
  static const CreateStaffDtoRoleEnum hod = _$createStaffDtoRoleEnum_hod;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'hod_tvet')
  static const CreateStaffDtoRoleEnum hodTvet =
      _$createStaffDtoRoleEnum_hodTvet;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'department_chair')
  static const CreateStaffDtoRoleEnum departmentChair =
      _$createStaffDtoRoleEnum_departmentChair;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'program_coordinator')
  static const CreateStaffDtoRoleEnum programCoordinator =
      _$createStaffDtoRoleEnum_programCoordinator;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'games_master')
  static const CreateStaffDtoRoleEnum gamesMaster =
      _$createStaffDtoRoleEnum_gamesMaster;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'discipline_master')
  static const CreateStaffDtoRoleEnum disciplineMaster =
      _$createStaffDtoRoleEnum_disciplineMaster;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'industrial_liaison')
  static const CreateStaffDtoRoleEnum industrialLiaison =
      _$createStaffDtoRoleEnum_industrialLiaison;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'attachment_coordinator')
  static const CreateStaffDtoRoleEnum attachmentCoordinator =
      _$createStaffDtoRoleEnum_attachmentCoordinator;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'admin')
  static const CreateStaffDtoRoleEnum admin = _$createStaffDtoRoleEnum_admin;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'school_admin')
  static const CreateStaffDtoRoleEnum schoolAdmin =
      _$createStaffDtoRoleEnum_schoolAdmin;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'bursar')
  static const CreateStaffDtoRoleEnum bursar = _$createStaffDtoRoleEnum_bursar;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'finance')
  static const CreateStaffDtoRoleEnum finance =
      _$createStaffDtoRoleEnum_finance;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'exam_officer')
  static const CreateStaffDtoRoleEnum examOfficer =
      _$createStaffDtoRoleEnum_examOfficer;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'class_teacher')
  static const CreateStaffDtoRoleEnum classTeacher =
      _$createStaffDtoRoleEnum_classTeacher;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'teacher')
  static const CreateStaffDtoRoleEnum teacher =
      _$createStaffDtoRoleEnum_teacher;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'professor')
  static const CreateStaffDtoRoleEnum professor =
      _$createStaffDtoRoleEnum_professor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'associate_professor')
  static const CreateStaffDtoRoleEnum associateProfessor =
      _$createStaffDtoRoleEnum_associateProfessor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'senior_lecturer')
  static const CreateStaffDtoRoleEnum seniorLecturer =
      _$createStaffDtoRoleEnum_seniorLecturer;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'lecturer')
  static const CreateStaffDtoRoleEnum lecturer =
      _$createStaffDtoRoleEnum_lecturer;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'assistant_lecturer')
  static const CreateStaffDtoRoleEnum assistantLecturer =
      _$createStaffDtoRoleEnum_assistantLecturer;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'tutorial_assistant')
  static const CreateStaffDtoRoleEnum tutorialAssistant =
      _$createStaffDtoRoleEnum_tutorialAssistant;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'academic_advisor')
  static const CreateStaffDtoRoleEnum academicAdvisor =
      _$createStaffDtoRoleEnum_academicAdvisor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'research_assistant')
  static const CreateStaffDtoRoleEnum researchAssistant =
      _$createStaffDtoRoleEnum_researchAssistant;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'chief_instructor')
  static const CreateStaffDtoRoleEnum chiefInstructor =
      _$createStaffDtoRoleEnum_chiefInstructor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'instructor')
  static const CreateStaffDtoRoleEnum instructor =
      _$createStaffDtoRoleEnum_instructor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'workshop_supervisor')
  static const CreateStaffDtoRoleEnum workshopSupervisor =
      _$createStaffDtoRoleEnum_workshopSupervisor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'technician')
  static const CreateStaffDtoRoleEnum technician =
      _$createStaffDtoRoleEnum_technician;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'librarian')
  static const CreateStaffDtoRoleEnum librarian =
      _$createStaffDtoRoleEnum_librarian;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'lab_technician')
  static const CreateStaffDtoRoleEnum labTechnician =
      _$createStaffDtoRoleEnum_labTechnician;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'nurse')
  static const CreateStaffDtoRoleEnum nurse = _$createStaffDtoRoleEnum_nurse;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'counselor')
  static const CreateStaffDtoRoleEnum counselor =
      _$createStaffDtoRoleEnum_counselor;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'matron')
  static const CreateStaffDtoRoleEnum matron = _$createStaffDtoRoleEnum_matron;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'patron')
  static const CreateStaffDtoRoleEnum patron = _$createStaffDtoRoleEnum_patron;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'warden')
  static const CreateStaffDtoRoleEnum warden = _$createStaffDtoRoleEnum_warden;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'security')
  static const CreateStaffDtoRoleEnum security =
      _$createStaffDtoRoleEnum_security;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'driver')
  static const CreateStaffDtoRoleEnum driver = _$createStaffDtoRoleEnum_driver;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'store_keeper')
  static const CreateStaffDtoRoleEnum storeKeeper =
      _$createStaffDtoRoleEnum_storeKeeper;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'transport_officer')
  static const CreateStaffDtoRoleEnum transportOfficer =
      _$createStaffDtoRoleEnum_transportOfficer;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'maintenance_officer')
  static const CreateStaffDtoRoleEnum maintenanceOfficer =
      _$createStaffDtoRoleEnum_maintenanceOfficer;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'cook')
  static const CreateStaffDtoRoleEnum cook = _$createStaffDtoRoleEnum_cook;

  /// Canonical application role granted to the staff member
  @BuiltValueEnumConst(wireName: r'cleaner')
  static const CreateStaffDtoRoleEnum cleaner =
      _$createStaffDtoRoleEnum_cleaner;

  static Serializer<CreateStaffDtoRoleEnum> get serializer =>
      _$createStaffDtoRoleEnumSerializer;

  const CreateStaffDtoRoleEnum._(String name) : super(name);

  static BuiltSet<CreateStaffDtoRoleEnum> get values =>
      _$createStaffDtoRoleEnumValues;
  static CreateStaffDtoRoleEnum valueOf(String name) =>
      _$createStaffDtoRoleEnumValueOf(name);
}

class CreateStaffDtoEmployeeTypeEnum extends EnumClass {
  /// Type of employment
  @BuiltValueEnumConst(wireName: r'full_time')
  static const CreateStaffDtoEmployeeTypeEnum fullTime =
      _$createStaffDtoEmployeeTypeEnum_fullTime;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'part_time')
  static const CreateStaffDtoEmployeeTypeEnum partTime =
      _$createStaffDtoEmployeeTypeEnum_partTime;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'contract')
  static const CreateStaffDtoEmployeeTypeEnum contract =
      _$createStaffDtoEmployeeTypeEnum_contract;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'intern')
  static const CreateStaffDtoEmployeeTypeEnum intern =
      _$createStaffDtoEmployeeTypeEnum_intern;

  /// Type of employment
  @BuiltValueEnumConst(wireName: r'consultant')
  static const CreateStaffDtoEmployeeTypeEnum consultant =
      _$createStaffDtoEmployeeTypeEnum_consultant;

  static Serializer<CreateStaffDtoEmployeeTypeEnum> get serializer =>
      _$createStaffDtoEmployeeTypeEnumSerializer;

  const CreateStaffDtoEmployeeTypeEnum._(String name) : super(name);

  static BuiltSet<CreateStaffDtoEmployeeTypeEnum> get values =>
      _$createStaffDtoEmployeeTypeEnumValues;
  static CreateStaffDtoEmployeeTypeEnum valueOf(String name) =>
      _$createStaffDtoEmployeeTypeEnumValueOf(name);
}
