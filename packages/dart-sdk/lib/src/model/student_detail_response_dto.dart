//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_detail_guardian_link_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_detail_response_dto.g.dart';

/// StudentDetailResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [admissionNumber]
/// * [firstName]
/// * [middleName]
/// * [lastName]
/// * [preferredName]
/// * [dateOfBirth]
/// * [gender]
/// * [nationality]
/// * [nationalId]
/// * [photoUrl]
/// * [currentStatus]
/// * [enrollmentDate]
/// * [graduationDate]
/// * [withdrawalDate]
/// * [withdrawalReason]
/// * [specialNeeds]
/// * [createdAt]
/// * [updatedAt]
/// * [deletedAt]
/// * [guardianEmail]
/// * [guardianName]
/// * [guardianPhone]
/// * [guardianRelationship]
/// * [profileId]
/// * [studentGuardians]
/// * [studentEnrollments] - Live enrolment rows, each with its class section and class (all columns)
@BuiltValue()
abstract class StudentDetailResponseDto
    implements
        Built<StudentDetailResponseDto, StudentDetailResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'middle_name')
  String? get middleName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'preferred_name')
  String? get preferredName;

  @BuiltValueField(wireName: r'date_of_birth')
  DateTime get dateOfBirth;

  @BuiltValueField(wireName: r'gender')
  String get gender;

  @BuiltValueField(wireName: r'nationality')
  String? get nationality;

  @BuiltValueField(wireName: r'national_id')
  String? get nationalId;

  @BuiltValueField(wireName: r'photo_url')
  String? get photoUrl;

  @BuiltValueField(wireName: r'current_status')
  String get currentStatus;

  @BuiltValueField(wireName: r'enrollment_date')
  DateTime get enrollmentDate;

  @BuiltValueField(wireName: r'graduation_date')
  DateTime? get graduationDate;

  @BuiltValueField(wireName: r'withdrawal_date')
  DateTime? get withdrawalDate;

  @BuiltValueField(wireName: r'withdrawal_reason')
  String? get withdrawalReason;

  @BuiltValueField(wireName: r'special_needs')
  String? get specialNeeds;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  @BuiltValueField(wireName: r'guardian_email')
  String? get guardianEmail;

  @BuiltValueField(wireName: r'guardian_name')
  String? get guardianName;

  @BuiltValueField(wireName: r'guardian_phone')
  String? get guardianPhone;

  @BuiltValueField(wireName: r'guardian_relationship')
  String? get guardianRelationship;

  @BuiltValueField(wireName: r'profile_id')
  String? get profileId;

  @BuiltValueField(wireName: r'student_guardians')
  BuiltList<StudentDetailGuardianLinkDto> get studentGuardians;

  /// Live enrolment rows, each with its class section and class (all columns)
  @BuiltValueField(wireName: r'student_enrollments')
  BuiltList<BuiltMap<String, JsonObject?>> get studentEnrollments;

  StudentDetailResponseDto._();

  factory StudentDetailResponseDto([
    void updates(StudentDetailResponseDtoBuilder b),
  ]) = _$StudentDetailResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentDetailResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentDetailResponseDto> get serializer =>
      _$StudentDetailResponseDtoSerializer();
}

class _$StudentDetailResponseDtoSerializer
    implements PrimitiveSerializer<StudentDetailResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentDetailResponseDto,
    _$StudentDetailResponseDto,
  ];

  @override
  final String wireName = r'StudentDetailResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentDetailResponseDto object, {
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
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'middle_name';
    yield object.middleName == null
        ? null
        : serializers.serialize(
            object.middleName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'preferred_name';
    yield object.preferredName == null
        ? null
        : serializers.serialize(
            object.preferredName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'date_of_birth';
    yield serializers.serialize(
      object.dateOfBirth,
      specifiedType: const FullType(DateTime),
    );
    yield r'gender';
    yield serializers.serialize(
      object.gender,
      specifiedType: const FullType(String),
    );
    yield r'nationality';
    yield object.nationality == null
        ? null
        : serializers.serialize(
            object.nationality,
            specifiedType: const FullType.nullable(String),
          );
    yield r'national_id';
    yield object.nationalId == null
        ? null
        : serializers.serialize(
            object.nationalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'photo_url';
    yield object.photoUrl == null
        ? null
        : serializers.serialize(
            object.photoUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'current_status';
    yield serializers.serialize(
      object.currentStatus,
      specifiedType: const FullType(String),
    );
    yield r'enrollment_date';
    yield serializers.serialize(
      object.enrollmentDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'graduation_date';
    yield object.graduationDate == null
        ? null
        : serializers.serialize(
            object.graduationDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdrawal_date';
    yield object.withdrawalDate == null
        ? null
        : serializers.serialize(
            object.withdrawalDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdrawal_reason';
    yield object.withdrawalReason == null
        ? null
        : serializers.serialize(
            object.withdrawalReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'special_needs';
    yield object.specialNeeds == null
        ? null
        : serializers.serialize(
            object.specialNeeds,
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
    yield r'guardian_email';
    yield object.guardianEmail == null
        ? null
        : serializers.serialize(
            object.guardianEmail,
            specifiedType: const FullType.nullable(String),
          );
    yield r'guardian_name';
    yield object.guardianName == null
        ? null
        : serializers.serialize(
            object.guardianName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'guardian_phone';
    yield object.guardianPhone == null
        ? null
        : serializers.serialize(
            object.guardianPhone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'guardian_relationship';
    yield object.guardianRelationship == null
        ? null
        : serializers.serialize(
            object.guardianRelationship,
            specifiedType: const FullType.nullable(String),
          );
    yield r'profile_id';
    yield object.profileId == null
        ? null
        : serializers.serialize(
            object.profileId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'student_guardians';
    yield serializers.serialize(
      object.studentGuardians,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentDetailGuardianLinkDto),
      ]),
    );
    yield r'student_enrollments';
    yield serializers.serialize(
      object.studentEnrollments,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentDetailResponseDto object, {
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
    required StudentDetailResponseDtoBuilder result,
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
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.preferredName = valueDes;
          break;
        case r'date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
        case r'nationality':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nationality = valueDes;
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
        case r'photo_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.photoUrl = valueDes;
          break;
        case r'current_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentStatus = valueDes;
          break;
        case r'enrollment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.enrollmentDate = valueDes;
          break;
        case r'graduation_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.graduationDate = valueDes;
          break;
        case r'withdrawal_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawalDate = valueDes;
          break;
        case r'withdrawal_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.withdrawalReason = valueDes;
          break;
        case r'special_needs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.specialNeeds = valueDes;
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
        case r'guardian_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guardianEmail = valueDes;
          break;
        case r'guardian_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guardianName = valueDes;
          break;
        case r'guardian_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guardianPhone = valueDes;
          break;
        case r'guardian_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guardianRelationship = valueDes;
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
        case r'student_guardians':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentDetailGuardianLinkDto),
                    ]),
                  )
                  as BuiltList<StudentDetailGuardianLinkDto>;
          result.studentGuardians.replace(valueDes);
          break;
        case r'student_enrollments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.studentEnrollments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentDetailResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentDetailResponseDtoBuilder();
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
