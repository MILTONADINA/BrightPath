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
/// * [lastName] - Last name
/// * [dateOfBirth] - Date of birth (ISO string)
/// * [gender] - Gender
/// * [admissionNumber] - Admission number
@BuiltValue()
abstract class UpdateStudentDto
    implements Built<UpdateStudentDto, UpdateStudentDtoBuilder> {
  /// First name
  @BuiltValueField(wireName: r'first_name')
  String? get firstName;

  /// Last name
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
