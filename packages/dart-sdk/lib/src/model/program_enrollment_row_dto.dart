//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/program_enrollment_student_dto.dart';
import 'package:brightpath_api/src/model/program_enrollment_program_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'program_enrollment_row_dto.g.dart';

/// ProgramEnrollmentRowDto
///
/// Properties:
/// * [id]
/// * [registrationNumber]
/// * [students]
/// * [programs]
@BuiltValue()
abstract class ProgramEnrollmentRowDto
    implements Built<ProgramEnrollmentRowDto, ProgramEnrollmentRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'registration_number')
  String get registrationNumber;

  @BuiltValueField(wireName: r'students')
  ProgramEnrollmentStudentDto get students;

  @BuiltValueField(wireName: r'programs')
  ProgramEnrollmentProgramDto get programs;

  ProgramEnrollmentRowDto._();

  factory ProgramEnrollmentRowDto([
    void updates(ProgramEnrollmentRowDtoBuilder b),
  ]) = _$ProgramEnrollmentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgramEnrollmentRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgramEnrollmentRowDto> get serializer =>
      _$ProgramEnrollmentRowDtoSerializer();
}

class _$ProgramEnrollmentRowDtoSerializer
    implements PrimitiveSerializer<ProgramEnrollmentRowDto> {
  @override
  final Iterable<Type> types = const [
    ProgramEnrollmentRowDto,
    _$ProgramEnrollmentRowDto,
  ];

  @override
  final String wireName = r'ProgramEnrollmentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgramEnrollmentRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'registration_number';
    yield serializers.serialize(
      object.registrationNumber,
      specifiedType: const FullType(String),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(ProgramEnrollmentStudentDto),
    );
    yield r'programs';
    yield serializers.serialize(
      object.programs,
      specifiedType: const FullType(ProgramEnrollmentProgramDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgramEnrollmentRowDto object, {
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
    required ProgramEnrollmentRowDtoBuilder result,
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
        case r'registration_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationNumber = valueDes;
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ProgramEnrollmentStudentDto),
                  )
                  as ProgramEnrollmentStudentDto;
          result.students.replace(valueDes);
          break;
        case r'programs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ProgramEnrollmentProgramDto),
                  )
                  as ProgramEnrollmentProgramDto;
          result.programs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgramEnrollmentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgramEnrollmentRowDtoBuilder();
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
