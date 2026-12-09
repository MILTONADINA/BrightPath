//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_import_profile_dto.g.dart';

/// StaffImportProfileDto
///
/// Properties:
/// * [role]
/// * [id] - IGNORED — the server provisions the auth user and returns the real id.
/// * [tenantId] - IGNORED — tenant is derived from the authenticated caller.
/// * [fullName] - Full name of the staff member
/// * [schoolId] - Organization/school id
/// * [email] - Email address
/// * [phone] - Phone number
/// * [dateOfBirth] - Date of birth (ISO date)
/// * [gender] - Gender
@BuiltValue()
abstract class StaffImportProfileDto
    implements Built<StaffImportProfileDto, StaffImportProfileDtoBuilder> {
  @BuiltValueField(wireName: r'role')
  StaffImportProfileDtoRoleEnum? get role;
  // enum roleEnum {  principal,  deputy_principal,  deputy_academics,  director_of_studies,  senior_master,  vice_chancellor,  deputy_vice_chancellor,  registrar,  university_bursar,  dean,  associate_dean,  tvet_principal,  tvet_deputy,  tvet_registrar,  hod,  hod_tvet,  department_chair,  program_coordinator,  games_master,  discipline_master,  industrial_liaison,  attachment_coordinator,  admin,  school_admin,  bursar,  finance,  exam_officer,  class_teacher,  teacher,  professor,  associate_professor,  senior_lecturer,  lecturer,  assistant_lecturer,  tutorial_assistant,  academic_advisor,  research_assistant,  chief_instructor,  instructor,  workshop_supervisor,  technician,  librarian,  lab_technician,  nurse,  counselor,  matron,  patron,  warden,  security,  driver,  store_keeper,  transport_officer,  maintenance_officer,  cook,  cleaner,  };

  /// IGNORED — the server provisions the auth user and returns the real id.
  @BuiltValueField(wireName: r'id')
  String? get id;

  /// IGNORED — tenant is derived from the authenticated caller.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Full name of the staff member
  @BuiltValueField(wireName: r'full_name')
  String get fullName;

  /// Organization/school id
  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  /// Email address
  @BuiltValueField(wireName: r'email')
  String? get email;

  /// Phone number
  @BuiltValueField(wireName: r'phone')
  String? get phone;

  /// Date of birth (ISO date)
  @BuiltValueField(wireName: r'date_of_birth')
  String? get dateOfBirth;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  String? get gender;

  StaffImportProfileDto._();

  factory StaffImportProfileDto([
    void updates(StaffImportProfileDtoBuilder b),
  ]) = _$StaffImportProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffImportProfileDtoBuilder b) =>
      b..role = StaffImportProfileDtoRoleEnum.valueOf('teacher');

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffImportProfileDto> get serializer =>
      _$StaffImportProfileDtoSerializer();
}

class _$StaffImportProfileDtoSerializer
    implements PrimitiveSerializer<StaffImportProfileDto> {
  @override
  final Iterable<Type> types = const [
    StaffImportProfileDto,
    _$StaffImportProfileDto,
  ];

  @override
  final String wireName = r'StaffImportProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffImportProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(StaffImportProfileDtoRoleEnum),
      );
    }
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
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
    yield r'full_name';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
    if (object.schoolId != null) {
      yield r'school_id';
      yield serializers.serialize(
        object.schoolId,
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
    if (object.dateOfBirth != null) {
      yield r'date_of_birth';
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
    StaffImportProfileDto object, {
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
    required StaffImportProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffImportProfileDtoRoleEnum,
                    ),
                  )
                  as StaffImportProfileDtoRoleEnum;
          result.role = valueDes;
          break;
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
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fullName = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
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
  StaffImportProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffImportProfileDtoBuilder();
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

class StaffImportProfileDtoRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'principal')
  static const StaffImportProfileDtoRoleEnum principal =
      _$staffImportProfileDtoRoleEnum_principal;
  @BuiltValueEnumConst(wireName: r'deputy_principal')
  static const StaffImportProfileDtoRoleEnum deputyPrincipal =
      _$staffImportProfileDtoRoleEnum_deputyPrincipal;
  @BuiltValueEnumConst(wireName: r'deputy_academics')
  static const StaffImportProfileDtoRoleEnum deputyAcademics =
      _$staffImportProfileDtoRoleEnum_deputyAcademics;
  @BuiltValueEnumConst(wireName: r'director_of_studies')
  static const StaffImportProfileDtoRoleEnum directorOfStudies =
      _$staffImportProfileDtoRoleEnum_directorOfStudies;
  @BuiltValueEnumConst(wireName: r'senior_master')
  static const StaffImportProfileDtoRoleEnum seniorMaster =
      _$staffImportProfileDtoRoleEnum_seniorMaster;
  @BuiltValueEnumConst(wireName: r'vice_chancellor')
  static const StaffImportProfileDtoRoleEnum viceChancellor =
      _$staffImportProfileDtoRoleEnum_viceChancellor;
  @BuiltValueEnumConst(wireName: r'deputy_vice_chancellor')
  static const StaffImportProfileDtoRoleEnum deputyViceChancellor =
      _$staffImportProfileDtoRoleEnum_deputyViceChancellor;
  @BuiltValueEnumConst(wireName: r'registrar')
  static const StaffImportProfileDtoRoleEnum registrar =
      _$staffImportProfileDtoRoleEnum_registrar;
  @BuiltValueEnumConst(wireName: r'university_bursar')
  static const StaffImportProfileDtoRoleEnum universityBursar =
      _$staffImportProfileDtoRoleEnum_universityBursar;
  @BuiltValueEnumConst(wireName: r'dean')
  static const StaffImportProfileDtoRoleEnum dean =
      _$staffImportProfileDtoRoleEnum_dean;
  @BuiltValueEnumConst(wireName: r'associate_dean')
  static const StaffImportProfileDtoRoleEnum associateDean =
      _$staffImportProfileDtoRoleEnum_associateDean;
  @BuiltValueEnumConst(wireName: r'tvet_principal')
  static const StaffImportProfileDtoRoleEnum tvetPrincipal =
      _$staffImportProfileDtoRoleEnum_tvetPrincipal;
  @BuiltValueEnumConst(wireName: r'tvet_deputy')
  static const StaffImportProfileDtoRoleEnum tvetDeputy =
      _$staffImportProfileDtoRoleEnum_tvetDeputy;
  @BuiltValueEnumConst(wireName: r'tvet_registrar')
  static const StaffImportProfileDtoRoleEnum tvetRegistrar =
      _$staffImportProfileDtoRoleEnum_tvetRegistrar;
  @BuiltValueEnumConst(wireName: r'hod')
  static const StaffImportProfileDtoRoleEnum hod =
      _$staffImportProfileDtoRoleEnum_hod;
  @BuiltValueEnumConst(wireName: r'hod_tvet')
  static const StaffImportProfileDtoRoleEnum hodTvet =
      _$staffImportProfileDtoRoleEnum_hodTvet;
  @BuiltValueEnumConst(wireName: r'department_chair')
  static const StaffImportProfileDtoRoleEnum departmentChair =
      _$staffImportProfileDtoRoleEnum_departmentChair;
  @BuiltValueEnumConst(wireName: r'program_coordinator')
  static const StaffImportProfileDtoRoleEnum programCoordinator =
      _$staffImportProfileDtoRoleEnum_programCoordinator;
  @BuiltValueEnumConst(wireName: r'games_master')
  static const StaffImportProfileDtoRoleEnum gamesMaster =
      _$staffImportProfileDtoRoleEnum_gamesMaster;
  @BuiltValueEnumConst(wireName: r'discipline_master')
  static const StaffImportProfileDtoRoleEnum disciplineMaster =
      _$staffImportProfileDtoRoleEnum_disciplineMaster;
  @BuiltValueEnumConst(wireName: r'industrial_liaison')
  static const StaffImportProfileDtoRoleEnum industrialLiaison =
      _$staffImportProfileDtoRoleEnum_industrialLiaison;
  @BuiltValueEnumConst(wireName: r'attachment_coordinator')
  static const StaffImportProfileDtoRoleEnum attachmentCoordinator =
      _$staffImportProfileDtoRoleEnum_attachmentCoordinator;
  @BuiltValueEnumConst(wireName: r'admin')
  static const StaffImportProfileDtoRoleEnum admin =
      _$staffImportProfileDtoRoleEnum_admin;
  @BuiltValueEnumConst(wireName: r'school_admin')
  static const StaffImportProfileDtoRoleEnum schoolAdmin =
      _$staffImportProfileDtoRoleEnum_schoolAdmin;
  @BuiltValueEnumConst(wireName: r'bursar')
  static const StaffImportProfileDtoRoleEnum bursar =
      _$staffImportProfileDtoRoleEnum_bursar;
  @BuiltValueEnumConst(wireName: r'finance')
  static const StaffImportProfileDtoRoleEnum finance =
      _$staffImportProfileDtoRoleEnum_finance;
  @BuiltValueEnumConst(wireName: r'exam_officer')
  static const StaffImportProfileDtoRoleEnum examOfficer =
      _$staffImportProfileDtoRoleEnum_examOfficer;
  @BuiltValueEnumConst(wireName: r'class_teacher')
  static const StaffImportProfileDtoRoleEnum classTeacher =
      _$staffImportProfileDtoRoleEnum_classTeacher;
  @BuiltValueEnumConst(wireName: r'teacher')
  static const StaffImportProfileDtoRoleEnum teacher =
      _$staffImportProfileDtoRoleEnum_teacher;
  @BuiltValueEnumConst(wireName: r'professor')
  static const StaffImportProfileDtoRoleEnum professor =
      _$staffImportProfileDtoRoleEnum_professor;
  @BuiltValueEnumConst(wireName: r'associate_professor')
  static const StaffImportProfileDtoRoleEnum associateProfessor =
      _$staffImportProfileDtoRoleEnum_associateProfessor;
  @BuiltValueEnumConst(wireName: r'senior_lecturer')
  static const StaffImportProfileDtoRoleEnum seniorLecturer =
      _$staffImportProfileDtoRoleEnum_seniorLecturer;
  @BuiltValueEnumConst(wireName: r'lecturer')
  static const StaffImportProfileDtoRoleEnum lecturer =
      _$staffImportProfileDtoRoleEnum_lecturer;
  @BuiltValueEnumConst(wireName: r'assistant_lecturer')
  static const StaffImportProfileDtoRoleEnum assistantLecturer =
      _$staffImportProfileDtoRoleEnum_assistantLecturer;
  @BuiltValueEnumConst(wireName: r'tutorial_assistant')
  static const StaffImportProfileDtoRoleEnum tutorialAssistant =
      _$staffImportProfileDtoRoleEnum_tutorialAssistant;
  @BuiltValueEnumConst(wireName: r'academic_advisor')
  static const StaffImportProfileDtoRoleEnum academicAdvisor =
      _$staffImportProfileDtoRoleEnum_academicAdvisor;
  @BuiltValueEnumConst(wireName: r'research_assistant')
  static const StaffImportProfileDtoRoleEnum researchAssistant =
      _$staffImportProfileDtoRoleEnum_researchAssistant;
  @BuiltValueEnumConst(wireName: r'chief_instructor')
  static const StaffImportProfileDtoRoleEnum chiefInstructor =
      _$staffImportProfileDtoRoleEnum_chiefInstructor;
  @BuiltValueEnumConst(wireName: r'instructor')
  static const StaffImportProfileDtoRoleEnum instructor =
      _$staffImportProfileDtoRoleEnum_instructor;
  @BuiltValueEnumConst(wireName: r'workshop_supervisor')
  static const StaffImportProfileDtoRoleEnum workshopSupervisor =
      _$staffImportProfileDtoRoleEnum_workshopSupervisor;
  @BuiltValueEnumConst(wireName: r'technician')
  static const StaffImportProfileDtoRoleEnum technician =
      _$staffImportProfileDtoRoleEnum_technician;
  @BuiltValueEnumConst(wireName: r'librarian')
  static const StaffImportProfileDtoRoleEnum librarian =
      _$staffImportProfileDtoRoleEnum_librarian;
  @BuiltValueEnumConst(wireName: r'lab_technician')
  static const StaffImportProfileDtoRoleEnum labTechnician =
      _$staffImportProfileDtoRoleEnum_labTechnician;
  @BuiltValueEnumConst(wireName: r'nurse')
  static const StaffImportProfileDtoRoleEnum nurse =
      _$staffImportProfileDtoRoleEnum_nurse;
  @BuiltValueEnumConst(wireName: r'counselor')
  static const StaffImportProfileDtoRoleEnum counselor =
      _$staffImportProfileDtoRoleEnum_counselor;
  @BuiltValueEnumConst(wireName: r'matron')
  static const StaffImportProfileDtoRoleEnum matron =
      _$staffImportProfileDtoRoleEnum_matron;
  @BuiltValueEnumConst(wireName: r'patron')
  static const StaffImportProfileDtoRoleEnum patron =
      _$staffImportProfileDtoRoleEnum_patron;
  @BuiltValueEnumConst(wireName: r'warden')
  static const StaffImportProfileDtoRoleEnum warden =
      _$staffImportProfileDtoRoleEnum_warden;
  @BuiltValueEnumConst(wireName: r'security')
  static const StaffImportProfileDtoRoleEnum security =
      _$staffImportProfileDtoRoleEnum_security;
  @BuiltValueEnumConst(wireName: r'driver')
  static const StaffImportProfileDtoRoleEnum driver =
      _$staffImportProfileDtoRoleEnum_driver;
  @BuiltValueEnumConst(wireName: r'store_keeper')
  static const StaffImportProfileDtoRoleEnum storeKeeper =
      _$staffImportProfileDtoRoleEnum_storeKeeper;
  @BuiltValueEnumConst(wireName: r'transport_officer')
  static const StaffImportProfileDtoRoleEnum transportOfficer =
      _$staffImportProfileDtoRoleEnum_transportOfficer;
  @BuiltValueEnumConst(wireName: r'maintenance_officer')
  static const StaffImportProfileDtoRoleEnum maintenanceOfficer =
      _$staffImportProfileDtoRoleEnum_maintenanceOfficer;
  @BuiltValueEnumConst(wireName: r'cook')
  static const StaffImportProfileDtoRoleEnum cook =
      _$staffImportProfileDtoRoleEnum_cook;
  @BuiltValueEnumConst(wireName: r'cleaner')
  static const StaffImportProfileDtoRoleEnum cleaner =
      _$staffImportProfileDtoRoleEnum_cleaner;

  static Serializer<StaffImportProfileDtoRoleEnum> get serializer =>
      _$staffImportProfileDtoRoleEnumSerializer;

  const StaffImportProfileDtoRoleEnum._(String name) : super(name);

  static BuiltSet<StaffImportProfileDtoRoleEnum> get values =>
      _$staffImportProfileDtoRoleEnumValues;
  static StaffImportProfileDtoRoleEnum valueOf(String name) =>
      _$staffImportProfileDtoRoleEnumValueOf(name);
}
