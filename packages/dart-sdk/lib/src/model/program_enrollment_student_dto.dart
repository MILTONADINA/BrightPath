//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/program_enrollment_profile_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'program_enrollment_student_dto.g.dart';

/// ProgramEnrollmentStudentDto
///
/// Properties:
/// * [profiles]
@BuiltValue()
abstract class ProgramEnrollmentStudentDto
    implements
        Built<ProgramEnrollmentStudentDto, ProgramEnrollmentStudentDtoBuilder> {
  @BuiltValueField(wireName: r'profiles')
  ProgramEnrollmentProfileDto get profiles;

  ProgramEnrollmentStudentDto._();

  factory ProgramEnrollmentStudentDto([
    void updates(ProgramEnrollmentStudentDtoBuilder b),
  ]) = _$ProgramEnrollmentStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgramEnrollmentStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgramEnrollmentStudentDto> get serializer =>
      _$ProgramEnrollmentStudentDtoSerializer();
}

class _$ProgramEnrollmentStudentDtoSerializer
    implements PrimitiveSerializer<ProgramEnrollmentStudentDto> {
  @override
  final Iterable<Type> types = const [
    ProgramEnrollmentStudentDto,
    _$ProgramEnrollmentStudentDto,
  ];

  @override
  final String wireName = r'ProgramEnrollmentStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgramEnrollmentStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profiles';
    yield serializers.serialize(
      object.profiles,
      specifiedType: const FullType(ProgramEnrollmentProfileDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgramEnrollmentStudentDto object, {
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
    required ProgramEnrollmentStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profiles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ProgramEnrollmentProfileDto),
                  )
                  as ProgramEnrollmentProfileDto;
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
  ProgramEnrollmentStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgramEnrollmentStudentDtoBuilder();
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
