//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_student_dto.g.dart';

/// UpdateStudentDto
///
/// Properties:
/// * [firstName] - First name
/// * [lastName] - Last name (may be empty)
/// * [dateOfBirth] - Date of birth (ISO string)
/// * [gender] - Gender
/// * [admissionNumber] - Admission number
/// * [dateOfBirthChangeReason] - Why the date of birth changed. Required when date_of_birth differs from the stored value; recorded in the audit trail.
/// * [parentalConsentId] - Granted verifiable parental consent record of this student. Required when the tenant's child-consent policy is enabled with verifiable parental consent and the new date of birth makes the student a minor.
@BuiltValue()
abstract class UpdateStudentDto
    implements Built<UpdateStudentDto, UpdateStudentDtoBuilder> {
  /// First name
  @BuiltValueField(wireName: r'first_name')
  String? get firstName;

  /// Last name (may be empty)
  @BuiltValueField(wireName: r'last_name')
  String? get lastName;

  /// Date of birth (ISO string)
  @BuiltValueField(wireName: r'date_of_birth')
  String? get dateOfBirth;

  /// Gender
  @BuiltValueField(wireName: r'gender')
  String? get gender;

  /// Admission number
  @BuiltValueField(wireName: r'admission_number')
  String? get admissionNumber;

  /// Why the date of birth changed. Required when date_of_birth differs from the stored value; recorded in the audit trail.
  @BuiltValueField(wireName: r'date_of_birth_change_reason')
  String? get dateOfBirthChangeReason;

  /// Granted verifiable parental consent record of this student. Required when the tenant's child-consent policy is enabled with verifiable parental consent and the new date of birth makes the student a minor.
  @BuiltValueField(wireName: r'parental_consent_id')
  String? get parentalConsentId;

  UpdateStudentDto._();

  factory UpdateStudentDto([void updates(UpdateStudentDtoBuilder b)]) =
      _$UpdateStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateStudentDto> get serializer =>
      _$UpdateStudentDtoSerializer();
}

class _$UpdateStudentDtoSerializer
    implements PrimitiveSerializer<UpdateStudentDto> {
  @override
  final Iterable<Type> types = const [UpdateStudentDto, _$UpdateStudentDto];

  @override
  final String wireName = r'UpdateStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.firstName != null) {
      yield r'first_name';
      yield serializers.serialize(
        object.firstName,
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
    if (object.admissionNumber != null) {
      yield r'admission_number';
      yield serializers.serialize(
        object.admissionNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.dateOfBirthChangeReason != null) {
      yield r'date_of_birth_change_reason';
      yield serializers.serialize(
        object.dateOfBirthChangeReason,
        specifiedType: const FullType(String),
      );
    }
    if (object.parentalConsentId != null) {
      yield r'parental_consent_id';
      yield serializers.serialize(
        object.parentalConsentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateStudentDto object, {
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
    required UpdateStudentDtoBuilder result,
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
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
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
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        case r'date_of_birth_change_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dateOfBirthChangeReason = valueDes;
          break;
        case r'parental_consent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.parentalConsentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateStudentDtoBuilder();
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
