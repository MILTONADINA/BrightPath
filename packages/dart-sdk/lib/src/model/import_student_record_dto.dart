//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'import_student_record_dto.g.dart';

/// ImportStudentRecordDto
///
/// Properties:
/// * [profileId] - Existing profile identifier
/// * [admissionNumber] - Admission number
/// * [dateOfBirth] - Authoritative date of birth (ISO 8601)
/// * [gender] - Authoritative gender
/// * [admissionDate] - Admission date (ISO 8601)
/// * [status] - Student status
/// * [guardianName] - Guardian full name
/// * [guardianPhone] - Guardian phone
/// * [guardianEmail] - Guardian email
/// * [guardianRelationship] - Guardian relationship
/// * [guardianId] - Existing guardian to link (same school). Needed to reuse a guardian whose phone or email matches; otherwise 409.
/// * [medicalInfo] - Medical conditions imported into the encrypted record
@BuiltValue()
abstract class ImportStudentRecordDto
    implements Built<ImportStudentRecordDto, ImportStudentRecordDtoBuilder> {
  /// Existing profile identifier
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  /// Admission number
  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  /// Authoritative date of birth (ISO 8601)
  @BuiltValueField(wireName: r'date_of_birth')
  String get dateOfBirth;

  /// Authoritative gender
  @BuiltValueField(wireName: r'gender')
  ImportStudentRecordDtoGenderEnum get gender;
  // enum genderEnum {  male,  female,  other,  prefer_not_to_say,  };

  /// Admission date (ISO 8601)
  @BuiltValueField(wireName: r'admission_date')
  String? get admissionDate;

  /// Student status
  @BuiltValueField(wireName: r'status')
  ImportStudentRecordDtoStatusEnum get status;
  // enum statusEnum {  active,  inactive,  enrolled,  graduated,  transferred,  withdrawn,  suspended,  };

  /// Guardian full name
  @BuiltValueField(wireName: r'guardian_name')
  String? get guardianName;

  /// Guardian phone
  @BuiltValueField(wireName: r'guardian_phone')
  String? get guardianPhone;

  /// Guardian email
  @BuiltValueField(wireName: r'guardian_email')
  String? get guardianEmail;

  /// Guardian relationship
  @BuiltValueField(wireName: r'guardian_relationship')
  String? get guardianRelationship;

  /// Existing guardian to link (same school). Needed to reuse a guardian whose phone or email matches; otherwise 409.
  @BuiltValueField(wireName: r'guardian_id')
  String? get guardianId;

  /// Medical conditions imported into the encrypted record
  @BuiltValueField(wireName: r'medical_info')
  String? get medicalInfo;

  ImportStudentRecordDto._();

  factory ImportStudentRecordDto([
    void updates(ImportStudentRecordDtoBuilder b),
  ]) = _$ImportStudentRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ImportStudentRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ImportStudentRecordDto> get serializer =>
      _$ImportStudentRecordDtoSerializer();
}

class _$ImportStudentRecordDtoSerializer
    implements PrimitiveSerializer<ImportStudentRecordDto> {
  @override
  final Iterable<Type> types = const [
    ImportStudentRecordDto,
    _$ImportStudentRecordDto,
  ];

  @override
  final String wireName = r'ImportStudentRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ImportStudentRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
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
      specifiedType: const FullType(ImportStudentRecordDtoGenderEnum),
    );
    if (object.admissionDate != null) {
      yield r'admission_date';
      yield serializers.serialize(
        object.admissionDate,
        specifiedType: const FullType(String),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ImportStudentRecordDtoStatusEnum),
    );
    if (object.guardianName != null) {
      yield r'guardian_name';
      yield serializers.serialize(
        object.guardianName,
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
    if (object.guardianEmail != null) {
      yield r'guardian_email';
      yield serializers.serialize(
        object.guardianEmail,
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
    if (object.guardianId != null) {
      yield r'guardian_id';
      yield serializers.serialize(
        object.guardianId,
        specifiedType: const FullType(String),
      );
    }
    if (object.medicalInfo != null) {
      yield r'medical_info';
      yield serializers.serialize(
        object.medicalInfo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ImportStudentRecordDto object, {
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
    required ImportStudentRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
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
                      ImportStudentRecordDtoGenderEnum,
                    ),
                  )
                  as ImportStudentRecordDtoGenderEnum;
          result.gender = valueDes;
          break;
        case r'admission_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ImportStudentRecordDtoStatusEnum,
                    ),
                  )
                  as ImportStudentRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'guardian_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianName = valueDes;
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
        case r'guardian_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianEmail = valueDes;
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
        case r'guardian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianId = valueDes;
          break;
        case r'medical_info':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.medicalInfo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ImportStudentRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ImportStudentRecordDtoBuilder();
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

class ImportStudentRecordDtoGenderEnum extends EnumClass {
  /// Authoritative gender
  @BuiltValueEnumConst(wireName: r'male')
  static const ImportStudentRecordDtoGenderEnum male =
      _$importStudentRecordDtoGenderEnum_male;

  /// Authoritative gender
  @BuiltValueEnumConst(wireName: r'female')
  static const ImportStudentRecordDtoGenderEnum female =
      _$importStudentRecordDtoGenderEnum_female;

  /// Authoritative gender
  @BuiltValueEnumConst(wireName: r'other')
  static const ImportStudentRecordDtoGenderEnum other =
      _$importStudentRecordDtoGenderEnum_other;

  /// Authoritative gender
  @BuiltValueEnumConst(wireName: r'prefer_not_to_say')
  static const ImportStudentRecordDtoGenderEnum preferNotToSay =
      _$importStudentRecordDtoGenderEnum_preferNotToSay;

  static Serializer<ImportStudentRecordDtoGenderEnum> get serializer =>
      _$importStudentRecordDtoGenderEnumSerializer;

  const ImportStudentRecordDtoGenderEnum._(String name) : super(name);

  static BuiltSet<ImportStudentRecordDtoGenderEnum> get values =>
      _$importStudentRecordDtoGenderEnumValues;
  static ImportStudentRecordDtoGenderEnum valueOf(String name) =>
      _$importStudentRecordDtoGenderEnumValueOf(name);
}

class ImportStudentRecordDtoStatusEnum extends EnumClass {
  /// Student status
  @BuiltValueEnumConst(wireName: r'active')
  static const ImportStudentRecordDtoStatusEnum active =
      _$importStudentRecordDtoStatusEnum_active;

  /// Student status
  @BuiltValueEnumConst(wireName: r'inactive')
  static const ImportStudentRecordDtoStatusEnum inactive =
      _$importStudentRecordDtoStatusEnum_inactive;

  /// Student status
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const ImportStudentRecordDtoStatusEnum enrolled =
      _$importStudentRecordDtoStatusEnum_enrolled;

  /// Student status
  @BuiltValueEnumConst(wireName: r'graduated')
  static const ImportStudentRecordDtoStatusEnum graduated =
      _$importStudentRecordDtoStatusEnum_graduated;

  /// Student status
  @BuiltValueEnumConst(wireName: r'transferred')
  static const ImportStudentRecordDtoStatusEnum transferred =
      _$importStudentRecordDtoStatusEnum_transferred;

  /// Student status
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const ImportStudentRecordDtoStatusEnum withdrawn =
      _$importStudentRecordDtoStatusEnum_withdrawn;

  /// Student status
  @BuiltValueEnumConst(wireName: r'suspended')
  static const ImportStudentRecordDtoStatusEnum suspended =
      _$importStudentRecordDtoStatusEnum_suspended;

  static Serializer<ImportStudentRecordDtoStatusEnum> get serializer =>
      _$importStudentRecordDtoStatusEnumSerializer;

  const ImportStudentRecordDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ImportStudentRecordDtoStatusEnum> get values =>
      _$importStudentRecordDtoStatusEnumValues;
  static ImportStudentRecordDtoStatusEnum valueOf(String name) =>
      _$importStudentRecordDtoStatusEnumValueOf(name);
}
