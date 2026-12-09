//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/enrollment_profile_name_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_student_with_profile_ref_dto.g.dart';

/// EnrollmentStudentWithProfileRefDto
///
/// Properties:
/// * [id]
/// * [firstName]
/// * [lastName]
/// * [admissionNumber]
/// * [profiles]
@BuiltValue()
abstract class EnrollmentStudentWithProfileRefDto
    implements
        Built<
          EnrollmentStudentWithProfileRefDto,
          EnrollmentStudentWithProfileRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'admission_number')
  String get admissionNumber;

  @BuiltValueField(wireName: r'profiles')
  EnrollmentProfileNameRefDto? get profiles;

  EnrollmentStudentWithProfileRefDto._();

  factory EnrollmentStudentWithProfileRefDto([
    void updates(EnrollmentStudentWithProfileRefDtoBuilder b),
  ]) = _$EnrollmentStudentWithProfileRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentStudentWithProfileRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentStudentWithProfileRefDto> get serializer =>
      _$EnrollmentStudentWithProfileRefDtoSerializer();
}

class _$EnrollmentStudentWithProfileRefDtoSerializer
    implements PrimitiveSerializer<EnrollmentStudentWithProfileRefDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentStudentWithProfileRefDto,
    _$EnrollmentStudentWithProfileRefDto,
  ];

  @override
  final String wireName = r'EnrollmentStudentWithProfileRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentStudentWithProfileRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'admission_number';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(EnrollmentProfileNameRefDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentStudentWithProfileRefDto object, {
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
    required EnrollmentStudentWithProfileRefDtoBuilder result,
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
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        case r'profiles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      EnrollmentProfileNameRefDto,
                    ),
                  )
                  as EnrollmentProfileNameRefDto?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentStudentWithProfileRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentStudentWithProfileRefDtoBuilder();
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
